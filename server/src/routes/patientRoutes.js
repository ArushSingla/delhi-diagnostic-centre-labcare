import { Router } from "express";
import fs from "node:fs";
import bcrypt from "bcryptjs";
import prisma from "../config/db.js";
import { auth } from "../middleware/auth.js";
import { asyncRoute } from "../middleware/errorHandler.js";
import { upload, validateFileMagicBytes } from "../middleware/upload.js";
import {
  publicBookingRateLimiter,
  uploadRateLimiter,
  aiRateLimiter,
} from "../middleware/security.js";
import { communicationService } from "../services/communicationService.js";
import { pdfService } from "../services/pdfService.js";
import { aiService } from "../services/aiService.js";
import { pickLeastLoadedTechnician } from "../services/dispatchService.js";
import { sanitizeReportForPublic } from "../utils/sanitize.js";
import { validatePasswordStrength } from "../utils/authCrypto.js";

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
    const { fullName, phone, email, address, gender, dateOfBirth, currentPassword, password } =
      req.body;
    const patient = await prisma.patient.findUnique({
      where: { userId: req.user.id },
      include: { user: true },
    });
    if (!patient) return res.status(404).json({ error: "Patient record not found" });

    let passwordHash;
    if (password && String(password).trim()) {
      const pwError = validatePasswordStrength(password);
      if (pwError) {
        return res.status(400).json({ error: pwError });
      }
      if (!currentPassword) {
        return res.status(400).json({ error: "Current password is required to change password" });
      }
      const ok = await bcrypt.compare(String(currentPassword), patient.user.passwordHash);
      if (!ok) {
        return res.status(400).json({ error: "Current password does not match" });
      }
      passwordHash = await bcrypt.hash(String(password), 12);
    }

    const nextEmail = email ? String(email).toLowerCase().trim() : patient.email;
    if (nextEmail && nextEmail !== patient.email) {
      const existingUser = await prisma.user.findUnique({ where: { email: nextEmail } });
      if (existingUser && existingUser.id !== req.user.id) {
        return res.status(409).json({ error: "Email already taken by another account" });
      }
    }

    if (phone && String(phone).trim() !== patient.phone) {
      const existingPhone = await prisma.patient.findFirst({
        where: { phone: String(phone).trim() },
      });
      if (existingPhone && existingPhone.id !== patient.id) {
        return res
          .status(409)
          .json({ error: "Phone number already associated with another profile" });
      }
    }

    let nextDob = patient.dateOfBirth;
    if (dateOfBirth) {
      const parsed = new Date(dateOfBirth);
      if (!Number.isNaN(parsed.getTime())) nextDob = parsed;
    }

    const updated = await prisma.$transaction(async (tx) => {
      const p = await tx.patient.update({
        where: { id: patient.id },
        data: {
          fullName: fullName ? String(fullName).trim() : patient.fullName,
          phone: phone ? String(phone).trim() : patient.phone,
          email: nextEmail,
          address: address !== undefined ? address : patient.address,
          gender: gender || patient.gender,
          dateOfBirth: nextDob,
        },
      });

      const userUpdate = {};
      if (fullName) userUpdate.name = String(fullName).trim();
      if (nextEmail) userUpdate.email = nextEmail;
      if (passwordHash) {
        userUpdate.passwordHash = passwordHash;
        userUpdate.tokenVersion = { increment: 1 };
      }

      if (Object.keys(userUpdate).length > 0) {
        await tx.user.update({
          where: { id: req.user.id },
          data: userUpdate,
        });
      }
      if (passwordHash) {
        await tx.session.updateMany({
          where: { userId: req.user.id, revokedAt: null },
          data: { revokedAt: new Date() },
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
  publicBookingRateLimiter,
  asyncRoute(async (req, res) => {
    const patient = await prisma.patient.findUnique({
      where: { userId: req.user.id },
    });
    if (!patient) return res.status(404).json({ error: "Patient record not found" });

    const { scheduledAt, testIds = [], notes, collectionType, paymentMethod = "COD" } = req.body;
    if (!scheduledAt) {
      return res.status(400).json({ error: "Please select a date and time" });
    }
    const slotDate = new Date(scheduledAt);
    if (Number.isNaN(slotDate.getTime())) {
      return res.status(400).json({ error: "Invalid appointment date/time" });
    }

    let selectedTests = [];
    if (Array.isArray(testIds) && testIds.length > 0) {
      selectedTests = await prisma.test.findMany({
        where: { id: { in: testIds.map(String) }, active: true },
      });
    }

    const testTotalPaise = selectedTests.reduce((sum, t) => sum + t.pricePaise, 0);
    const isHome = collectionType === "HOME" || (typeof notes === "string" && notes.includes("HOME PICKUP"));
    if (isHome) {
      const explicitPin = String(req.body.pincode || "").trim();
      const extractedPin = (String(`${notes || ""} ${patient.address || ""}`).match(/\b\d{6}\b/) || [])[0] || "";
      const bookingPin = explicitPin || extractedPin;
      if (bookingPin && bookingPin !== "126102") {
        return res.status(400).json({
          error: "Home sample collection is only available for pincode 126102. Please select Centre Visit instead.",
        });
      }
    }
    const homeFeePaise = isHome && testTotalPaise < 50000 && testTotalPaise > 0 ? 15000 : 0;
    const finalTotalPaise = testTotalPaise + homeFeePaise;

    const assignedTechnicianId = await pickLeastLoadedTechnician();
    const cleanMethod = String(paymentMethod).toUpperCase() === "ONLINE" ? "ONLINE" : "COD";
    const paymentStatus = cleanMethod === "ONLINE" ? "PENDING_PAYMENT" : "PENDING_COLLECTION";

    const bookingNote = `${isHome ? "[HOME PICKUP] " : "[CENTRE VISIT] "}${String(notes || "").slice(0, 1000)}`;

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
          title: "New Patient Portal Booking",
          message: `${patient.fullName} booked ${selectedTests.length} tests via self-service portal.`,
          type: "APPOINTMENT_BOOKED",
        })),
      });
    }

    // Non-blocking booking confirmation dispatch
    communicationService
      .sendBookingConfirmation({
        patient,
        appointment,
        tests: selectedTests,
        totalAmountPaise: finalTotalPaise,
        collectionType: isHome ? "HOME" : "CENTRE",
      })
      .catch((err) => console.warn("Booking confirmation dispatch error:", err?.message || err));

    res.status(201).json(appointment);
  }),
);

// ----------------------------------------------------
// Patient Appointment Tax Invoice (Authenticated)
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

    const testTotalPaise = appt.requestedTests.reduce(
      (sum, t) => sum + (t.test ? t.test.pricePaise : 0),
      0,
    );
    const isHome = appt.notes && appt.notes.includes("[HOME PICKUP");
    const homePickupFeePaise = isHome && testTotalPaise < 50000 && testTotalPaise > 0 ? 15000 : 0;
    const subtotalPaise = testTotalPaise + homePickupFeePaise;

    res.json({
      invoiceNumber: `INV-${appt.id.slice(-8).toUpperCase()}`,
      invoiceDate: appt.createdAt,
      patient: cleanPatient(appt.patient),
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
// Patient Prescription Upload (Magic-byte validated, authenticated URL)
// ----------------------------------------------------
router.post(
  "/prescriptions",
  uploadRateLimiter,
  upload.single("prescription"),
  asyncRoute(async (req, res) => {
    if (!req.file) {
      return res.status(400).json({ error: "No prescription document or image attached" });
    }

    if (!validateFileMagicBytes(req.file.path)) {
      fs.unlink(req.file.path, () => {});
      return res.status(400).json({
        error: "Invalid file content. Only genuine JPG, PNG, WebP images and PDFs are permitted.",
      });
    }

    const patient = await prisma.patient.findUnique({
      where: { userId: req.user.id },
    });
    if (!patient) {
      fs.unlink(req.file.path, () => {});
      return res.status(404).json({ error: "Patient record not found" });
    }

    res.status(201).json({
      success: true,
      filename: req.file.filename,
      originalName: req.file.originalname,
      url: `/api/files/prescriptions/${req.file.filename}`,
      message: "Prescription uploaded successfully. Our medical team will verify it with your booking.",
    });
  }),
);

// ----------------------------------------------------
// Patient Reports (sensitive hash fields stripped)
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

    res.json(reports.map(sanitizeReportForPublic));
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
// Patient AI Health Assistant (LLM + Live Lab DB Context)
// ----------------------------------------------------
router.post(
  "/ai-chat",
  aiRateLimiter,
  asyncRoute(async (req, res) => {
    const { message, history = [] } = req.body;
    if (!message?.trim()) return res.status(400).json({ error: "Message cannot be empty" });

    const patient = await prisma.patient.findUnique({
      where: { userId: req.user.id },
      select: { id: true, fullName: true, patientCode: true },
    });

    const [tests, packages, appointments, reports] = await Promise.all([
      prisma.test.findMany({
        where: { active: true },
        orderBy: { name: "asc" },
        select: {
          name: true,
          code: true,
          category: true,
          pricePaise: true,
          sampleType: true,
          preparation: true,
          turnaroundHours: true,
        },
      }),
      prisma.testPackage.findMany({
        where: { active: true },
        orderBy: { pricePaise: "asc" },
        select: { name: true, pricePaise: true },
      }),
      patient
        ? prisma.appointment.findMany({
            where: { patientId: patient.id },
            orderBy: { scheduledAt: "desc" },
            take: 3,
            select: {
              scheduledAt: true,
              status: true,
              paymentStatus: true,
              paymentAmountPaise: true,
            },
          })
        : Promise.resolve([]),
      patient
        ? prisma.report.findMany({
            where: { patientId: patient.id, status: "PUBLISHED" },
            orderBy: { createdAt: "desc" },
            take: 2,
            include: {
              tests: {
                include: { test: { select: { name: true } } },
              },
            },
          })
        : Promise.resolve([]),
    ]);

    const result = await aiService.generatePatientChatReply({
      message: String(message).trim().slice(0, 800),
      history,
      patient,
      tests,
      packages,
      appointments,
      reports,
    });

    res.json(result);
  }),
);

export default router;
