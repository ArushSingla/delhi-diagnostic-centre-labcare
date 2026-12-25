import { Router } from "express";
import bcrypt from "bcryptjs";
import prisma from "../config/db.js";
import { config } from "../config/env.js";
import { asyncRoute } from "../middleware/errorHandler.js";
import {
  publicBookingRateLimiter,
  publicReportRateLimiter,
  aiRateLimiter,
} from "../middleware/security.js";
import { communicationService } from "../services/communicationService.js";
import { paymentService } from "../services/paymentService.js";
import { pdfService } from "../services/pdfService.js";
import { aiService } from "../services/aiService.js";
import { pickLeastLoadedTechnician } from "../services/dispatchService.js";
import {
  makeCode,
  sanitizeReportForPublic,
  signReportSessionToken,
  verifyReportSessionToken,
} from "../utils/sanitize.js";

const router = Router();

const PACKAGE_TEST_CODES = {
  "Basic Vital Health Screening": ["CBC001", "GLU001", "LIP001", "KFT001", "URN001"],
  "Diabetic Care & Heart Health Package": ["HBA1C", "GLU001", "GLU002", "LIP001", "KFT001", "URN001"],
  "Comprehensive Fever & Infection Profile": ["CBC001", "DEN001", "WID001", "CRP001", "URN001"],
  "Full Body Executive Health Checkup (75+ Parameters)": [
    "CBC001", "LFT001", "KFT001", "LIP001", "THY001", "HBA1C", "GLU001", "URN001", "VITD01", "B12001",
  ],
  "Women’s Wellness & Hormonal Profile": [
    "CBC001", "THY001", "FE001", "VITD01", "B12001", "CAL001", "GLU001",
  ],
  "Women's Wellness & Hormonal Profile": [
    "CBC001", "THY001", "FE001", "VITD01", "B12001", "CAL001", "GLU001",
  ],
  "Senior Citizen Complete Wellness (Male / Female)": [
    "CBC001", "LFT001", "KFT001", "LIP001", "HBA1C", "GLU001", "THY001", "CAL001", "URI001", "VITD01", "B12001", "URN001",
  ],
};

/**
 * Helper to compute appointment pricing authoritatively from DB records
 */
async function calculateServerOrderAmount({ testIds = [], packageId = null, collectionType, notes }) {
  let selectedTests = [];
  if (Array.isArray(testIds) && testIds.length > 0) {
    selectedTests = await prisma.test.findMany({
      where: { id: { in: testIds.map(String) }, active: true },
    });
  }

  let baseTotalPaise = selectedTests.reduce((sum, t) => sum + t.pricePaise, 0);

  if (packageId) {
    const pkg = await prisma.testPackage.findFirst({
      where: { id: String(packageId), active: true },
    });
    if (pkg) {
      const includedCodes = new Set(PACKAGE_TEST_CODES[pkg.name] || []);
      if (includedCodes.size > 0) {
        const extraTestsPaise = selectedTests
          .filter((t) => !includedCodes.has(t.code))
          .reduce((sum, t) => sum + t.pricePaise, 0);
        baseTotalPaise = pkg.pricePaise + extraTestsPaise;
      } else {
        baseTotalPaise = pkg.pricePaise;
      }
    }
  }

  const isHome = collectionType === "HOME" || (typeof notes === "string" && notes.includes("HOME PICKUP"));
  const homeFeePaise = isHome && baseTotalPaise < 50000 && baseTotalPaise > 0 ? 10000 : 0;
  return {
    selectedTests,
    isHome,
    homeFeePaise,
    finalTotalPaise: baseTotalPaise + homeFeePaise,
  };
}

/**
 * Strict access check for public report endpoints:
 * - Lookup ONLY by qrTokenHash (never fallback to internal report.id)
 * - Require valid signed session token OR valid PIN whenever accessPinHash is set
 */
async function authorizePublicReport(req, res, include) {
  const token = req.params.token;
  if (!token || typeof token !== "string" || token.length < 6) {
    res.status(404).json({ error: "Verified diagnostic report not found" });
    return null;
  }

  const report = await prisma.report.findFirst({
    where: {
      qrTokenHash: token,
      status: "PUBLISHED",
    },
    include,
  });

  if (!report) {
    res.status(404).json({ error: "Verified diagnostic report not found" });
    return null;
  }

  if (report.accessPinHash) {
    const authHeader = req.headers.authorization || "";
    const bearer = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
    if (bearer && verifyReportSessionToken(bearer, report.id)) {
      return report;
    }

    const pin = req.body?.pin ?? req.body?.accessPin;
    if (pin === undefined || pin === null || String(pin).trim() === "") {
      res.status(401).json({ error: "Report access PIN is required" });
      return null;
    }

    const pinMatches = await bcrypt.compare(String(pin).trim(), report.accessPinHash);
    if (!pinMatches) {
      res.status(401).json({ error: "Invalid Report Access PIN" });
      return null;
    }
  }

  return report;
}

// ----------------------------------------------------
// Public Tests & Packages Catalogue (with in-memory cache to reduce DB hits)
// ----------------------------------------------------
let _testsCache = null;
let _testsCacheAt = 0;
const TESTS_TTL = 5 * 60 * 1000; // 5 minutes

router.get(
  "/tests",
  asyncRoute(async (_req, res) => {
    const now = Date.now();
    if (_testsCache && (now - _testsCacheAt) < TESTS_TTL) {
      res.setHeader("Cache-Control", "public, max-age=300");
      return res.json(_testsCache);
    }
    const tests = await prisma.test.findMany({
      where: { active: true },
      orderBy: { name: "asc" },
    });
    _testsCache = tests.map((t) => ({ ...t, price: t.pricePaise / 100 }));
    _testsCacheAt = now;
    res.setHeader("Cache-Control", "public, max-age=300");
    res.json(_testsCache);
  }),
);

let _pkgsCache = null;
let _pkgsCacheAt = 0;
const PKGS_TTL = 5 * 60 * 1000; // 5 minutes

router.get(
  "/packages",
  asyncRoute(async (_req, res) => {
    const now = Date.now();
    if (_pkgsCache && (now - _pkgsCacheAt) < PKGS_TTL) {
      res.setHeader("Cache-Control", "public, max-age=300");
      return res.json(_pkgsCache);
    }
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
    _pkgsCache = parsed;
    _pkgsCacheAt = Date.now();
    res.setHeader("Cache-Control", "public, max-age=300");
    res.json(parsed);
  }),
);

// ----------------------------------------------------
// Public Online Appointment Booking
// ----------------------------------------------------
router.post(
  "/appointments",
  publicBookingRateLimiter,
  asyncRoute(async (req, res) => {
    const {
      fullName,
      phone,
      email,
      gender,
      address,
      scheduledAt,
      testIds = [],
      packageId = null,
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
    const slotDate = new Date(scheduledAt);
    if (Number.isNaN(slotDate.getTime())) {
      return res.status(400).json({ error: "Invalid appointment date/time" });
    }

    const cleanMethod = String(paymentMethod).toUpperCase() === "ONLINE" ? "ONLINE" : "COD";
    const cleanPhone = String(phone).trim();

    // Reuse existing patient record without overwriting sensitive fields
    let patient = await prisma.patient.findFirst({ where: { phone: cleanPhone } });
    if (!patient) {
      patient = await prisma.patient.create({
        data: {
          patientCode: makeCode("PAT"),
          fullName: String(fullName).trim(),
          phone: cleanPhone,
          email: email?.trim() ? String(email).toLowerCase().trim() : null,
          gender: gender || "Other",
          address: address?.trim() || null,
        },
      });
    } else if (!patient.patientCode) {
      patient = await prisma.patient.update({
        where: { id: patient.id },
        data: { patientCode: makeCode("PAT") },
      });
    }

    const assignedTechnicianId = await pickLeastLoadedTechnician();
    const { selectedTests, isHome, finalTotalPaise } = await calculateServerOrderAmount({
      testIds,
      packageId,
      collectionType,
      notes,
    });

    if (isHome) {
      const explicitPin = String(req.body.pincode || "").trim();
      const extractedPin = (String(`${address || ""} ${notes || ""}`).match(/\b\d{6}\b/) || [])[0] || "";
      const bookingPin = explicitPin || extractedPin;
      if (bookingPin !== "126102") {
        return res.status(400).json({
          error: "Home sample collection is only available for pincode 126102. Please select Centre Visit instead.",
        });
      }
    }

    const bookingNote = `${isHome ? "[HOME PICKUP] " : "[CENTRE VISIT] "}${String(notes || "").slice(0, 1000)}`;

    // Security: NEVER auto-mark ONLINE bookings as PAID without verified payment gateway confirmation
    const paymentStatus = cleanMethod === "ONLINE" ? "PENDING_PAYMENT" : "PENDING_COLLECTION";

    const appointment = await prisma.appointment.create({
      data: {
        patientId: patient.id,
        scheduledAt: slotDate,
        notes: bookingNote,
        assignedTechnicianId,
        paymentMethod: cleanMethod,
        paymentStatus,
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
          message: `${patient.fullName} booked ${selectedTests.length} tests for ${slotDate.toLocaleDateString("en-IN")}.`,
          type: "APPOINTMENT_BOOKED",
        })),
      });
    }

    // Non-blocking confirmation notification
    communicationService
      .sendBookingConfirmation({
        patient,
        appointment,
        tests: selectedTests,
        totalAmountPaise: finalTotalPaise,
        collectionType: isHome ? "HOME" : "CENTRE",
      })
      .catch((err) => console.warn("Booking confirmation dispatch error:", err?.message || err));

    res.status(201).json({
      success: true,
      bookingReference: appointment.id.slice(-8).toUpperCase(),
      appointmentId: appointment.id,
      patientCode: patient.patientCode,
      patientName: patient.fullName,
      scheduledAt: appointment.scheduledAt,
      collectionType: isHome ? "HOME" : "CENTRE",
      paymentMethod: cleanMethod,
      paymentStatus,
      totalAmount: finalTotalPaise / 100,
      message:
        cleanMethod === "ONLINE"
          ? "Appointment created. Complete online payment to confirm your booking."
          : "Appointment confirmed! Your Patient ID has been generated.",
    });
  }),
);

// ----------------------------------------------------
// Payment Gateway Endpoints (Razorpay) — Server-Authoritative Pricing
// ----------------------------------------------------
router.get("/payment/config", (_req, res) => {
  const keyId = String(config.razorpayKeyId || "").trim();
  const keySecret = String(config.razorpayKeySecret || "").trim();
  const hasRealKeys =
    Boolean(keyId) &&
    Boolean(keySecret) &&
    !keyId.includes("your_key_id") &&
    !keySecret.includes("your_secret_key");

  if (hasRealKeys) {
    return res.json({
      onlineEnabled: true,
      mode: keyId.startsWith("rzp_live_") ? "live" : "test",
      keyId,
    });
  }

  if (!config.isProd) {
    return res.json({
      onlineEnabled: true,
      mode: "mock",
      keyId: "",
    });
  }

  return res.json({
    onlineEnabled: false,
    mode: "disabled",
    keyId: "",
  });
});

router.post(
  "/payment/order",
  publicBookingRateLimiter,
  asyncRoute(async (req, res) => {
    const { appointmentId, testIds = [], packageId = null, collectionType, notes } = req.body;

    let amountPaise = 0;
    let receipt = `rcpt_${Date.now()}`;
    let existingAppointment = null;

    if (appointmentId) {
      existingAppointment = await prisma.appointment.findUnique({
        where: { id: String(appointmentId) },
      });
      if (!existingAppointment) {
        return res.status(404).json({ error: "Appointment not found" });
      }
      if (existingAppointment.paymentStatus === "PAID") {
        return res.status(409).json({ error: "Appointment is already paid" });
      }
      amountPaise = existingAppointment.paymentAmountPaise;
      receipt = `rcpt_${existingAppointment.id.slice(-12)}`;
    } else {
      const calc = await calculateServerOrderAmount({ testIds, packageId, collectionType, notes });
      amountPaise = calc.finalTotalPaise;
    }

    if (!amountPaise || amountPaise <= 0) {
      return res.status(400).json({ error: "Please select valid tests or a package to initiate payment" });
    }

    const order = await paymentService.createOrder({
      amountPaise,
      receipt,
      notes: appointmentId ? { appointmentId: String(appointmentId) } : {},
    });

    if (existingAppointment && order.id) {
      await prisma.appointment.update({
        where: { id: existingAppointment.id },
        data: {
          paymentGatewayOrderId: order.id,
          paymentMethod: "ONLINE",
          paymentStatus: "PENDING_PAYMENT",
        },
      });
    }

    res.json({
      ...order,
      orderId: order.id,
      keyId: config.razorpayKeyId || "",
    });
  }),
);

router.post(
  "/payment/verify",
  publicBookingRateLimiter,
  asyncRoute(async (req, res) => {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature, appointmentId } = req.body;

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return res.status(400).json({ error: "Missing required payment verification fields" });
    }

    const isValid = paymentService.verifySignature({
      orderId: razorpay_order_id,
      paymentId: razorpay_payment_id,
      signature: razorpay_signature,
    });

    if (!isValid) {
      return res.status(400).json({ error: "Payment verification signature mismatch" });
    }

    // Look up authoritative appointment from DB by appointmentId or orderId
    const appt = appointmentId
      ? await prisma.appointment.findUnique({ where: { id: String(appointmentId) } })
      : await prisma.appointment.findFirst({ where: { paymentGatewayOrderId: String(razorpay_order_id) } });

    if (!appt) {
      return res.status(404).json({ error: "Matching appointment record not found for this payment order" });
    }

    if (appt.paymentGatewayOrderId && appt.paymentGatewayOrderId !== String(razorpay_order_id)) {
      return res.status(400).json({ error: "Payment order ID does not match this appointment" });
    }

    const updated = await paymentService.reconcilePayment({
      appointmentId: appt.id,
      paymentId: String(razorpay_payment_id),
      orderId: String(razorpay_order_id),
      amountPaise: appt.paymentAmountPaise,
    });

    let patientCode = updated.patient?.patientCode || "";
    if (!patientCode && updated.patient?.id) {
      const patchedPatient = await prisma.patient.update({
        where: { id: updated.patient.id },
        data: { patientCode: makeCode("PAT") },
      });
      patientCode = patchedPatient.patientCode;
    }

    res.json({
      success: true,
      appointmentId: updated.id,
      bookingReference: updated.id.slice(-8).toUpperCase(),
      patientCode,
      patientName: updated.patient?.fullName || "",
      scheduledAt: updated.scheduledAt,
      paymentId: updated.paymentGatewayPaymentId,
      totalAmount: updated.paymentAmountPaise / 100,
      paymentMethod: updated.paymentMethod,
      paymentStatus: updated.paymentStatus,
      message: "Payment verified and Patient ID generated!",
    });
  }),
);

router.post(
  "/payment/webhook",
  asyncRoute(async (req, res) => {
    const sig = req.headers["x-razorpay-signature"];
    const result = await paymentService.handleWebhook({
      rawBody: req.rawBody,
      body: req.body,
      signature: sig,
    });
    res.json(result);
  }),
);

// ----------------------------------------------------
// Public QR Report Verification & PDF Download (Strict PIN + Signed Session)
// ----------------------------------------------------
router.post(
  "/reports/:token/session",
  publicReportRateLimiter,
  asyncRoute(async (req, res) => {
    const report = await authorizePublicReport(req, res);
    if (!report) return;

    res.json({
      success: true,
      accessToken: signReportSessionToken(report.id),
      reportNumber: report.reportNumber,
    });
  }),
);

router.post(
  "/reports/:token/verify",
  publicReportRateLimiter,
  asyncRoute(async (req, res) => {
    const report = await authorizePublicReport(req, res, {
      patient: {
        select: {
          fullName: true,
          patientCode: true,
          gender: true,
        },
      },
      assignedTechnician: { select: { id: true, name: true } },
      tests: { include: { test: true } },
      aiExplanation: { select: { explanation: true } },
    });
    if (!report) return;

    res.json({
      ...sanitizeReportForPublic(report),
      accessToken: signReportSessionToken(report.id),
      aiExplanation: report.aiExplanation?.explanation || null,
    });
  }),
);

router.get(
  "/reports/:token/pdf",
  publicReportRateLimiter,
  asyncRoute(async (req, res) => {
    const report = await authorizePublicReport(req, res, {
      patient: true,
      assignedTechnician: { select: { id: true, name: true } },
      tests: { include: { test: true } },
    });
    if (!report) return;

    await pdfService.generateReportPdf(res, report);
  }),
);

router.post(
  "/reports/:token/ai",
  publicReportRateLimiter,
  aiRateLimiter,
  asyncRoute(async (req, res) => {
    const report = await authorizePublicReport(req, res, {
      patient: true,
      tests: { include: { test: true } },
      aiExplanation: true,
    });
    if (!report) return;

    if (report.aiExplanation) {
      return res.json({ explanation: report.aiExplanation.explanation });
    }

    const explanation = await aiService.generateReportExplanation(report);
    try {
      await prisma.aIExplanation.create({
        data: {
          reportId: report.id,
          explanation,
          modelName: config.groqApiKey ? config.aiModel : "Clinical Rule Engine",
        },
      });
    } catch {
      // Ignore if already created concurrently
    }

    res.json({ explanation });
  }),
);

router.post(
  "/feedback/verify-name",
  publicReportRateLimiter,
  asyncRoute(async (req, res) => {
    const cleanName = String(req.body?.name || "").trim();
    if (cleanName.length < 2) {
      return res.status(400).json({ verified: false, error: "Please enter your full name." });
    }

    const [patientMatch, userMatch] = await Promise.all([
      prisma.patient.findFirst({
        where: { fullName: { equals: cleanName, mode: "insensitive" } },
        select: { id: true },
      }),
      prisma.user.findFirst({
        where: { name: { equals: cleanName, mode: "insensitive" } },
        select: { id: true },
      }),
    ]);

    if (!patientMatch && !userMatch) {
      return res.status(403).json({
        verified: false,
        error: "Name not found in our records. Only registered patients can submit feedback.",
      });
    }

    res.json({ verified: true });
  }),
);

export default router;
