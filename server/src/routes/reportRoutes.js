import { Router } from "express";
import bcrypt from "bcryptjs";
import fs from "node:fs";
import prisma from "../config/db.js";
import { auth, staffOnly, adminOnly } from "../middleware/auth.js";
import { asyncRoute } from "../middleware/errorHandler.js";
import {
  upload,
  reportsDir,
  validateFileMagicBytes,
  resolveSafeUploadPath,
} from "../middleware/upload.js";
import { audit } from "../services/auditService.js";
import { pdfService } from "../services/pdfService.js";
import { communicationService } from "../services/communicationService.js";
import {
  makeCode,
  makeQrToken,
  makeAccessPin,
  sanitizeReportForStaff,
} from "../utils/sanitize.js";

const router = Router();

router.use(auth, staffOnly);

function canAccessReport(user, report) {
  if (!user || !report) return false;
  if (user.role === "ADMIN") return true;
  if (user.role === "LAB_TECHNICIAN") {
    return report.assignedTechnicianId === user.id;
  }
  return false;
}

router.get(
  "/",
  asyncRoute(async (req, res) => {
    const isTech = req.user.role === "LAB_TECHNICIAN";
    const where = isTech ? { assignedTechnicianId: req.user.id } : {};

    const reports = await prisma.report.findMany({
      where,
      include: {
        patient: true,
        assignedTechnician: { select: { id: true, name: true, email: true } },
        tests: { include: { test: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    res.json(reports.map(sanitizeReportForStaff));
  }),
);

router.post(
  "/",
  asyncRoute(async (req, res) => {
    const { patientId, testIds = [], accessPin, assignedTechnicianId } = req.body;
    if (!patientId || !Array.isArray(testIds) || !testIds.length) {
      return res.status(400).json({ error: "Patient and at least one test are required" });
    }

    const plainPin = accessPin ? String(accessPin).trim() : makeAccessPin();
    if (!/^\d{6}$/.test(plainPin)) {
      return res.status(400).json({ error: "Report access PIN must be exactly 6 digits" });
    }

    const reportNumber = makeCode("REP");
    const qrToken = makeQrToken();
    const accessPinHash = await bcrypt.hash(plainPin, 12);

    const report = await prisma.report.create({
      data: {
        reportNumber,
        qrTokenHash: qrToken,
        accessPinHash,
        patientId,
        assignedTechnicianId:
          req.user.role === "ADMIN" ? assignedTechnicianId || req.user.id : req.user.id,
        status: "DRAFT",
        tests: {
          create: testIds.map((testId) => ({
            testId,
            resultValue: "",
            referenceRange: "As per clinician",
            flag: "NORMAL",
          })),
        },
      },
      include: {
        patient: true,
        tests: { include: { test: true } },
        assignedTechnician: { select: { id: true, name: true } },
      },
    });

    await audit(req.user.id, "CREATE", "Report", report.id);
    // Return generated accessPin ONCE on creation so staff can share it with the patient
    res.status(201).json({
      ...sanitizeReportForStaff(report),
      accessPin: plainPin,
    });
  }),
);

router.patch(
  "/:id/results",
  asyncRoute(async (req, res) => {
    const { results = [] } = req.body;
    const report = await prisma.report.findUnique({
      where: { id: req.params.id },
      include: { tests: true },
    });
    if (!report) return res.status(404).json({ error: "Report not found" });

    if (!canAccessReport(req.user, report)) {
      return res.status(403).json({ error: "Access denied. Report is not assigned to you." });
    }

    const allowedIds = new Set(report.tests.map((t) => t.id));
    const updates = (Array.isArray(results) ? results : [])
      .filter((r) => r?.id && allowedIds.has(r.id))
      .map((r) =>
        prisma.reportTest.update({
          where: { id: r.id },
          data: {
            resultValue: r.resultValue !== undefined ? String(r.resultValue) : undefined,
            unit: r.unit,
            referenceRange: r.referenceRange,
            flag: r.flag || "NORMAL",
            technicianNote: r.technicianNote,
          },
        }),
      );

    // Atomic batched transaction instead of sequential N+1 awaits
    const [, updated] = await prisma.$transaction([
      ...updates,
      prisma.report.update({
        where: { id: report.id },
        data: { status: "PROCESSING" },
        include: {
          patient: true,
          tests: { include: { test: true } },
          assignedTechnician: { select: { id: true, name: true } },
        },
      }),
    ]);

    await audit(req.user.id, "UPDATE_RESULTS", "Report", report.id);
    res.json(sanitizeReportForStaff(updated));
  }),
);

router.post(
  "/:id/submit",
  asyncRoute(async (req, res) => {
    const existing = await prisma.report.findUnique({ where: { id: req.params.id } });
    if (!existing) return res.status(404).json({ error: "Report not found" });

    if (!canAccessReport(req.user, existing)) {
      return res.status(403).json({ error: "Access denied. Report is not assigned to you." });
    }

    const report = await prisma.report.update({
      where: { id: req.params.id },
      data: { status: "SUBMITTED" },
      include: {
        patient: true,
        tests: { include: { test: true } },
        assignedTechnician: { select: { id: true, name: true } },
      },
    });

    await audit(req.user.id, "SUBMIT_FOR_VERIFICATION", "Report", report.id);
    res.json(sanitizeReportForStaff(report));
  }),
);

router.post(
  "/:id/verify",
  adminOnly,
  asyncRoute(async (req, res) => {
    const report = await prisma.report.update({
      where: { id: req.params.id },
      data: { status: "VERIFIED" },
      include: {
        patient: true,
        tests: { include: { test: true } },
        assignedTechnician: { select: { id: true, name: true } },
      },
    });

    await audit(req.user.id, "VERIFY_REPORT", "Report", report.id);
    res.json(sanitizeReportForStaff(report));
  }),
);

router.post(
  "/:id/publish",
  adminOnly,
  asyncRoute(async (req, res) => {
    const report = await prisma.report.update({
      where: { id: req.params.id },
      data: { status: "PUBLISHED", publishedAt: new Date() },
      include: {
        patient: true,
        tests: { include: { test: true } },
        assignedTechnician: { select: { id: true, name: true } },
      },
    });

    await audit(req.user.id, "PUBLISH_REPORT", "Report", report.id);

    // Non-blocking notification dispatch
    communicationService
      .sendReportPublished({
        patient: report.patient,
        report,
      })
      .catch((err) => console.warn("Report published notification error:", err?.message || err));

    res.json(sanitizeReportForStaff(report));
  }),
);

router.get(
  "/:id/pdf",
  asyncRoute(async (req, res) => {
    const report = await prisma.report.findUnique({
      where: { id: req.params.id },
      include: {
        patient: true,
        assignedTechnician: { select: { id: true, name: true } },
        tests: { include: { test: true } },
      },
    });

    if (!report) return res.status(404).json({ error: "Report not found" });
    if (!canAccessReport(req.user, report)) {
      return res.status(403).json({ error: "Access denied. Report is not assigned to you." });
    }
    await pdfService.generateReportPdf(res, report);
  }),
);

router.post(
  "/:id/upload",
  upload.single("reportPdf"),
  asyncRoute(async (req, res) => {
    if (!req.file) return res.status(400).json({ error: "No document attached" });

    if (!validateFileMagicBytes(req.file.path)) {
      fs.unlink(req.file.path, () => {});
      return res.status(400).json({
        error: "Invalid file content. Only genuine PDF documents or images are permitted.",
      });
    }

    const existing = await prisma.report.findUnique({ where: { id: req.params.id } });
    if (!existing) {
      fs.unlink(req.file.path, () => {});
      return res.status(404).json({ error: "Report not found" });
    }
    if (!canAccessReport(req.user, existing)) {
      fs.unlink(req.file.path, () => {});
      return res.status(403).json({ error: "Access denied. Report is not assigned to you." });
    }

    // Security: Technicians cannot self-publish reports; require ADMIN verification/publish
    const nextStatus = req.user.role === "ADMIN" ? "PUBLISHED" : "SUBMITTED";
    const updateData = {
      pdfStorageKey: req.file.filename,
      status: nextStatus,
      ...(nextStatus === "PUBLISHED" ? { publishedAt: new Date() } : {}),
    };

    const report = await prisma.report.update({
      where: { id: req.params.id },
      data: updateData,
      include: { patient: true },
    });

    await audit(req.user.id, "UPLOAD_PDF", "Report", report.id);
    res.json(sanitizeReportForStaff(report));
  }),
);

router.get(
  "/:id/upload",
  asyncRoute(async (req, res) => {
    const report = await prisma.report.findUnique({ where: { id: req.params.id } });
    if (!report || !report.pdfStorageKey) {
      return res.status(404).json({ error: "No uploaded document found" });
    }
    if (!canAccessReport(req.user, report)) {
      return res.status(403).json({ error: "Access denied. Report is not assigned to you." });
    }
    const safePath = resolveSafeUploadPath(reportsDir, report.pdfStorageKey);
    if (!safePath || !fs.existsSync(safePath)) {
      return res.status(404).json({ error: "Document file not found on disk" });
    }
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Cache-Control", "private, no-store");
    res.sendFile(safePath);
  }),
);

export default router;
