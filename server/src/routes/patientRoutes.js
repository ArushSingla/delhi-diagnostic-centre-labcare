import { Router } from "express";
import bcrypt from "bcryptjs";
import prisma from "../config/db.js";
import { auth } from "../middleware/auth.js";
import { asyncRoute } from "../middleware/errorHandler.js";
import { upload } from "../middleware/upload.js";
import { communicationService } from "../services/communicationService.js";
import { pdfService } from "../services/pdfService.js";

const router = Router();

function cleanPatient(p) {
  return {
    id: p.id,
    patientCode: p.patientCode,
    fullName: p.fullName,
    phone: p.phone,
    email: p.email,
    gender: p.gender,
    dateOfBirth: p.dateOfBirth,
    address: p.address,
    createdAt: p.createdAt,
  };
}

// Ensure patient role
function patientOnly(req, res, next) {
  if (req.user?.role !== "PATIENT") {
    return res.status(403).json({ error: "Access denied. Patient portal credentials required." });
  }
  next();
}

router.use(auth, patientOnly);

// ----------------------------------------------------
// Patient Profile
// ----------------------------------------------------
router.get(
  "/me",
  asyncRoute(async (req, res) => {
    const patient = await prisma.patient.findUnique({
      where: { userId: req.user.id },
    });
    if (!patient) return res.status(404).json({ error: "Patient record not found" });
    res.json(cleanPatient(patient));
  }),
);

router.patch(
  "/me",
  asyncRoute(async (req, res) => {
    const { fullName, phone, email, address, gender, dateOfBirth, password } = req.body;
    const patient = await prisma.patient.findUnique({
      where: { userId: req.user.id },
      include: { user: true },
    });
    if (!patient) return res.status(404).json({ error: "Patient record not found" });

    let passwordHash;
    if (password && password.trim()) {
      if (password.length < 6) return res.status(400).json({ error: "Password must be at least 6 characters" });
      passwordHash = await bcrypt.hash(password, 12);
    }

    const nextEmail = email ? email.toLowerCase().trim() : patient.email;
    if (nextEmail && nextEmail !== patient.email) {
      const existingUser = await prisma.user.findUnique({ where: { email: nextEmail } });
      if (existingUser && existingUser.id !== req.user.id) {
        return res.status(409).json({ error: "Email already taken by another account" });
      }
    }

    if (phone && phone.trim() !== patient.phone) {
      const existingPhone = await prisma.patient.findFirst({ where: { phone: phone.trim() } });
      if (existingPhone && existingPhone.id !== patient.id) {
        return res.status(409).json({ error: "Phone number already associated with another profile" });
      }
    }

    const updated = await prisma.$transaction(async (tx) => {
      const p = await tx.patient.update({
        where: { id: patient.id },
        data: {
          fullName: fullName ? fullName.trim() : patient.fullName,
          phone: phone ? phone.trim() : patient.phone,
          email: nextEmail,
          address: address !== undefined ? address : patient.address,
          gender: gender || patient.gender,
          dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : patient.dateOfBirth,
        },
      });

      const userUpdate = {};
      if (fullName) userUpdate.name = fullName.trim();
      if (nextEmail) userUpdate.email = nextEmail;
      if (passwordHash) userUpdate.passwordHash = passwordHash;

      if (Object.keys(userUpdate).length > 0) {
        await tx.user.update({
          where: { id: req.user.id },
          data: userUpdate,
        });
      }

      return p;
    });

    res.json(cleanPatient(updated));
  }),
);

// ----------------------------------------------------
// Patient Appointments
// ----------------------------------------------------
router.get(
  "/appointments",
  asyncRoute(async (req, res) => {
    const patient = await prisma.patient.findUnique({
      where: { userId: req.user.id },
    });
    if (!patient) return res.json([]);

    const appointments = await prisma.appointment.findMany({
      where: { patientId: patient.id },
      include: {
        requestedTests: { include: { test: true } },
        assignedTechnician: { select: { id: true, name: true } },
      },
      orderBy: { scheduledAt: "desc" },
    });

    res.json(appointments);
  }),
);

router.post(
  "/appointments",
  asyncRoute(async (req, res) => {
    const patient = await prisma.patient.findUnique({
      where: { userId: req.user.id },
    });
    if (!patient) return res.status(404).json({ error: "Patient record not found" });

    const { scheduledAt, testIds = [], notes, collectionType, paymentMethod = "COD" } = req.body;
    if (!scheduledAt) {
      return res.status(400).json({ error: "Please select a date and time" });
    }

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

    const techs = await prisma.user.findMany({
      where: { role: "LAB_TECHNICIAN" },
      select: { id: true },
    });
    const assignedTechnicianId = techs.length > 0 ? techs[0].id : null;

    const bookingNote = `${isHome ? "[HOME PICKUP] " : "[CENTRE VISIT] "}${notes || ""}`;

    const appointment = await prisma.appointment.create({
      data: {
        patientId: patient.id,
        scheduledAt: new Date(scheduledAt),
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
          title: "New Patient Portal Booking",
          message: `${patient.fullName} booked ${selectedTests.length} tests via self-service portal.`,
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

    res.status(201).json(appointment);
  }),
);

// ----------------------------------------------------
// Patient Appointment Tax Invoice
// ----------------------------------------------------
router.get(
  "/appointments/:id/invoice",
  asyncRoute(async (req, res) => {
    const patient = await prisma.patient.findUnique({
      where: { userId: req.user.id },
    });
    if (!patient) return res.status(404).json({ error: "Patient profile not found" });

    const appt = await prisma.appointment.findFirst({
      where: { id: req.params.id, patientId: patient.id },
      include: {
        patient: true,
        requestedTests: { include: { test: true } },
      },
    });

    if (!appt) return res.status(404).json({ error: "Appointment record not found" });

    const wantsPdf =
      req.query.format === "pdf" ||
      req.query.download === "true" ||
      (req.headers.accept && req.headers.accept.includes("application/pdf"));

    if (wantsPdf) {
      return await pdfService.generateInvoicePdf(res, appt);
    }

    const testTotalPaise = appt.requestedTests.reduce((sum, t) => sum + (t.test ? t.test.pricePaise : 0), 0);
    const isHome = appt.notes && appt.notes.includes("[HOME PICKUP");
    const homePickupFeePaise = isHome && testTotalPaise < 50000 && testTotalPaise > 0 ? 15000 : 0;
    const subtotalPaise = testTotalPaise + homePickupFeePaise;

    res.json({
      invoiceNumber: `INV-${appt.id.slice(-8).toUpperCase()}`,
      invoiceDate: appt.createdAt,
      patient: appt.patient,
      items: appt.requestedTests.map((t) => ({
        description: t.test?.name || "Test",
        code: t.test?.code || "TST",
        category: t.test?.category || "Pathology",
        amount: (t.test?.pricePaise || 0) / 100,
      })),
      homePickupFee: homePickupFeePaise / 100,
      subtotal: subtotalPaise / 100,
      cgst: 0,
      sgst: 0,
      grandTotal: (appt.paymentAmountPaise || subtotalPaise) / 100,
      paymentMethod: appt.paymentMethod,
      paymentStatus: appt.paymentStatus,
    });
  }),
);

// ----------------------------------------------------
// Patient Prescription Upload
// ----------------------------------------------------
router.post(
  "/prescriptions",
  upload.single("prescription"),
  asyncRoute(async (req, res) => {
    if (!req.file) {
      return res.status(400).json({ error: "No prescription document or image attached" });
    }

    const patient = await prisma.patient.findUnique({
      where: { userId: req.user.id },
    });
    if (!patient) return res.status(404).json({ error: "Patient record not found" });

    res.status(201).json({
      success: true,
      filename: req.file.filename,
      originalName: req.file.originalname,
      url: `/uploads/prescriptions/${req.file.filename}`,
      message: "Prescription uploaded successfully. Our medical team will verify it with your booking.",
    });
  }),
);

// ----------------------------------------------------
// Patient Reports
// ----------------------------------------------------
router.get(
  "/reports",
  asyncRoute(async (req, res) => {
    const patient = await prisma.patient.findUnique({
      where: { userId: req.user.id },
    });
    if (!patient) return res.json([]);

    const reports = await prisma.report.findMany({
      where: { patientId: patient.id, status: "PUBLISHED" },
      include: {
        tests: { include: { test: true } },
        assignedTechnician: { select: { id: true, name: true } },
      },
      orderBy: { createdAt: "desc" },
    });

    res.json(reports);
  }),
);

router.get(
  "/reports/:id/pdf",
  asyncRoute(async (req, res) => {
    const patient = await prisma.patient.findUnique({
      where: { userId: req.user.id },
    });
    if (!patient) return res.status(404).json({ error: "Patient record not found" });

    const report = await prisma.report.findFirst({
      where: { id: req.params.id, patientId: patient.id, status: "PUBLISHED" },
      include: {
        patient: true,
        tests: { include: { test: true } },
        assignedTechnician: { select: { id: true, name: true } },
      },
    });

    if (!report) return res.status(404).json({ error: "Verified report not found" });

    await pdfService.generateReportPdf(res, report);
  }),
);

// ----------------------------------------------------
// Patient AI Health Assistant
// ----------------------------------------------------
router.post(
  "/ai-chat",
  asyncRoute(async (req, res) => {
    const { message } = req.body;
    if (!message?.trim()) return res.status(400).json({ error: "Message cannot be empty" });

    const lower = message.toLowerCase();
    let reply = "";

    if (lower.includes("fast") || lower.includes("eat") || lower.includes("food")) {
      reply = "For tests requiring fasting (such as Fasting Blood Sugar or Lipid Profile), maintain 10-12 hours of overnight fasting. You may drink plain water freely. Do not consume tea, coffee, milk, or breakfast before your blood draw.";
    } else if (lower.includes("report") || lower.includes("result") || lower.includes("time") || lower.includes("when")) {
      reply = "Most routine pathology tests (CBC, Blood Sugar, Urine R/M) are verified within 4-6 hours. Specialized profiles (Thyroid, Vitamin D, HbA1c) are typically published within 12-24 hours. You can view and download verified PDF reports anytime in your portal.";
    } else if (lower.includes("home") || lower.includes("pickup") || lower.includes("doorstep")) {
      reply = "Our trained phlebotomists follow strict NABL cold-chain sample transport protocols. Home sample collection is completely FREE for test orders above ₹500 (or ₹150 for smaller orders).";
    } else {
      reply = "Drink plenty of water before your appointment to make blood sample collection smooth and comfortable. Bring any ongoing medication details or previous reports. If you have specific clinical symptoms, our consultant pathologist will review your findings.";
    }

    res.json({ reply });
  }),
);

export default router;
