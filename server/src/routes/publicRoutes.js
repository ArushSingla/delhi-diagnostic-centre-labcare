import { Router } from "express";
import crypto from "node:crypto";
import bcrypt from "bcryptjs";
import prisma from "../config/db.js";
import { asyncRoute } from "../middleware/errorHandler.js";
import { upload } from "../middleware/upload.js";
import { communicationService } from "../services/communicationService.js";
import { paymentService } from "../services/paymentService.js";
import { pdfService } from "../services/pdfService.js";
import { aiService } from "../services/aiService.js";

const router = Router();

function makeCode(prefix) {
  return `${prefix}-${new Date().getFullYear()}-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
}

// ----------------------------------------------------
// Public Tests & Packages Catalogue
// ----------------------------------------------------
router.get(
  "/tests",
  asyncRoute(async (_req, res) => {
    const tests = await prisma.test.findMany({
      where: { active: true },
      orderBy: { name: "asc" },
    });
    res.json(tests.map((t) => ({ ...t, price: t.pricePaise / 100 })));
  }),
);

router.get(
  "/packages",
  asyncRoute(async (_req, res) => {
    const packages = await prisma.testPackage.findMany({
      where: { active: true },
      orderBy: { pricePaise: "asc" },
    });
    const parsed = packages.map((pkg) => {
      let meta = {};
      try {
        if (pkg.description && pkg.description.startsWith("{")) {
          meta = JSON.parse(pkg.description);
        }
      } catch {
        meta = {};
      }
      return {
        id: pkg.id,
        name: pkg.name,
        price: pkg.pricePaise / 100,
        pricePaise: pkg.pricePaise,
        tagline: meta.tagline || pkg.description || "Comprehensive diagnostic health package",
        badge: meta.badge || "RECOMMENDED",
        originalPrice: meta.originalPrice || Math.round((pkg.pricePaise / 100) * 2.2),
        savingPercent: meta.savingPercent || 55,
        sampleType: meta.sampleType || "Blood & Urine",
        fasting: meta.fasting || "Overnight fasting recommended",
        turnaroundHours: meta.turnaroundHours || 12,
        testsIncluded: meta.testsIncluded || [
          "Complete Blood Count (CBC)",
          "Liver Function Test",
          "Kidney Function Test",
          "Lipid Profile",
          "Blood Sugar",
          "Urine Routine",
        ],
      };
    });
    res.json(parsed);
  }),
);

// ----------------------------------------------------
// Public Online Appointment Booking
// ----------------------------------------------------
router.post(
  "/appointments",
  asyncRoute(async (req, res) => {
    const {
      fullName,
      phone,
      email,
      gender,
      address,
      scheduledAt,
      testIds = [],
      notes,
      collectionType,
      paymentMethod = "COD",
    } = req.body;

    if (!fullName?.trim() || !phone?.trim()) {
      return res.status(400).json({ error: "Patient name and contact phone are required" });
    }
    if (!scheduledAt) {
      return res.status(400).json({ error: "Please select a preferred date and time slot" });
    }

    // Upsert Patient record
    let patient = await prisma.patient.findFirst({ where: { phone: phone.trim() } });
    if (!patient) {
      patient = await prisma.patient.create({
        data: {
          patientCode: makeCode("PAT"),
          fullName: fullName.trim(),
          phone: phone.trim(),
          email: email?.trim() || null,
          gender: gender || "Other",
          address: address?.trim() || null,
        },
      });
    } else if (address?.trim() && !patient.address) {
      await prisma.patient.update({
        where: { id: patient.id },
        data: { address: address.trim() },
      });
    }

    // Auto-assign available lab technician
    const techs = await prisma.user.findMany({
      where: { role: "LAB_TECHNICIAN" },
      select: { id: true },
    });
    const assignedTechnicianId = techs.length > 0 ? techs[0].id : null;

    // Calculate Pricing & Home collection rule (Free > ₹500, else ₹150)
    let selectedTests = [];
    if (testIds.length > 0) {
      selectedTests = await prisma.test.findMany({
        where: { id: { in: testIds }, active: true },
      });
    }

    const testTotalPaise = selectedTests.reduce((sum, t) => sum + t.pricePaise, 0);
    const isHome = collectionType === "HOME" || (notes && notes.includes("HOME PICKUP"));
    const homeFeePaise = isHome && testTotalPaise < 50000 && testTotalPaise > 0 ? 15000 : 0;
    const finalTotalPaise = testTotalPaise + homeFeePaise;

    const slotDate = new Date(scheduledAt);
    const bookingNote = `${isHome ? "[HOME PICKUP] " : "[CENTRE VISIT] "}${notes || ""}`;

    const appointment = await prisma.appointment.create({
      data: {
        patientId: patient.id,
        scheduledAt: slotDate,
        notes: bookingNote,
        assignedTechnicianId,
        paymentMethod: paymentMethod.toUpperCase(),
        paymentStatus: paymentMethod.toUpperCase() === "ONLINE" ? "PAID" : "PENDING_COLLECTION",
        paymentAmountPaise: finalTotalPaise,
        requestedTests: {
          create: selectedTests.map((t) => ({ testId: t.id })),
        },
      },
      include: { requestedTests: { include: { test: true } } },
    });

    // Notify Admins
    const admins = await prisma.user.findMany({ where: { role: "ADMIN" }, select: { id: true } });
    if (admins.length) {
      await prisma.notification.createMany({
        data: admins.map((a) => ({
          userId: a.id,
          title: "New Diagnostic Booking",
          message: `${patient.fullName} (${patient.phone}) booked ${selectedTests.length} tests for ${slotDate.toLocaleDateString("en-IN")}.`,
          type: "APPOINTMENT_BOOKED",
        })),
      });
    }

    // Dispatch automated confirmation alert to patient
    await communicationService.sendBookingConfirmation({
      patient,
      appointment,
      tests: selectedTests,
      totalAmountPaise: finalTotalPaise,
      collectionType: isHome ? "HOME" : "CENTRE",
    });

    res.status(201).json({
      success: true,
      bookingReference: appointment.id.slice(-8).toUpperCase(),
      appointmentId: appointment.id,
      patientCode: patient.patientCode,
      totalAmount: finalTotalPaise / 100,
      message: "Appointment confirmed! Our phlebotomy team will assist you on schedule.",
    });
  }),
);

// ----------------------------------------------------
// Payment Gateway Endpoints (Razorpay)
// ----------------------------------------------------
router.post(
  "/payment/order",
  asyncRoute(async (req, res) => {
    const { amount, receipt = "rcpt_online" } = req.body;
    if (!amount || amount <= 0) {
      return res.status(400).json({ error: "Valid amount is required" });
    }
    const order = await paymentService.createOrder({
      amountPaise: Math.round(Number(amount) * 100),
      receipt,
    });
    res.json(order);
  }),
);

router.post(
  "/payment/verify",
  asyncRoute(async (req, res) => {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature, appointmentId, amount } = req.body;
    const isValid = paymentService.verifySignature({
      orderId: razorpay_order_id,
      paymentId: razorpay_payment_id,
      signature: razorpay_signature,
    });

    if (!isValid) {
      return res.status(400).json({ error: "Payment verification signature mismatch" });
    }

    if (appointmentId) {
      await paymentService.reconcilePayment({
        appointmentId,
        paymentId: razorpay_payment_id,
        orderId: razorpay_order_id,
        amountPaise: Math.round(Number(amount || 0) * 100),
      });
    }

    res.json({ success: true, message: "Payment verified successfully" });
  }),
);

router.post(
  "/payment/webhook",
  asyncRoute(async (req, res) => {
    const sig = req.headers["x-razorpay-signature"];
    const result = await paymentService.handleWebhook({ body: req.body, signature: sig });
    res.json(result);
  }),
);

// ----------------------------------------------------
// Public QR Report Verification & PDF Download
// ----------------------------------------------------
router.post(
  "/reports/:token/session",
  asyncRoute(async (req, res) => {
    const pin = req.body.pin || req.body.accessPin;
    const report = await prisma.report.findFirst({
      where: {
        OR: [{ qrTokenHash: req.params.token }, { id: req.params.token }],
        status: "PUBLISHED",
      },
    });

    if (!report) {
      return res.status(404).json({ error: "Verified diagnostic report not found" });
    }

    if (report.accessPinHash && pin) {
      const pinMatches = await bcrypt.compare(String(pin), report.accessPinHash);
      if (!pinMatches) {
        return res.status(401).json({ error: "Invalid Report Access PIN" });
      }
    }

    res.json({
      success: true,
      accessToken: `rpt_sess_${crypto.randomBytes(16).toString("hex")}`,
      reportNumber: report.reportNumber,
    });
  }),
);

router.post(
  "/reports/:token/verify",
  asyncRoute(async (req, res) => {
    const pin = req.body.pin || req.body.accessPin;
    const report = await prisma.report.findFirst({
      where: {
        OR: [{ qrTokenHash: req.params.token }, { id: req.params.token }],
        status: "PUBLISHED",
      },
      include: {
        patient: true,
        assignedTechnician: { select: { id: true, name: true } },
        tests: { include: { test: true } },
        aiExplanation: true,
      },
    });

    if (!report) {
      return res.status(404).json({ error: "Verified diagnostic report not found" });
    }

    if (report.accessPinHash && pin) {
      const pinMatches = await bcrypt.compare(String(pin), report.accessPinHash);
      if (!pinMatches) {
        return res.status(401).json({ error: "Invalid Report Access PIN" });
      }
    }

    res.json({
      ...report,
      aiExplanation: report.aiExplanation?.explanation || null,
    });
  }),
);

router.get(
  "/reports/:token/pdf",
  asyncRoute(async (req, res) => {
    const report = await prisma.report.findFirst({
      where: {
        OR: [{ qrTokenHash: req.params.token }, { id: req.params.token }],
        status: "PUBLISHED",
      },
      include: {
        patient: true,
        assignedTechnician: { select: { id: true, name: true } },
        tests: { include: { test: true } },
      },
    });

    if (!report) {
      return res.status(404).json({ error: "Published diagnostic report not found" });
    }

    await pdfService.generateReportPdf(res, report);
  }),
);

router.post(
  "/reports/:token/ai",
  asyncRoute(async (req, res) => {
    const report = await prisma.report.findFirst({
      where: {
        OR: [{ qrTokenHash: req.params.token }, { id: req.params.token }],
        status: "PUBLISHED",
      },
      include: {
        patient: true,
        tests: { include: { test: true } },
        aiExplanation: true,
      },
    });

    if (!report) {
      return res.status(404).json({ error: "Report not found" });
    }

    if (report.aiExplanation) {
      return res.json({ explanation: report.aiExplanation.explanation });
    }

    const explanation = await aiService.generateReportExplanation(report);
    try {
      await prisma.aIExplanation.create({
        data: {
          reportId: report.id,
          explanation,
          modelName: "Clinical AI Engine",
        },
      });
    } catch {
      // Ignore if already created
    }

    res.json({ explanation });
  }),
);

export default router;
