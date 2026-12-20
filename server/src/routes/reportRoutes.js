import { Router } from "express";
import bcrypt from "bcryptjs";
import crypto from "node:crypto";
import path from "node:path";
import fs from "node:fs";
import prisma from "../config/db.js";
import { auth, staffOnly, adminOnly } from "../middleware/auth.js";
import { asyncRoute } from "../middleware/errorHandler.js";
import { upload, reportsDir } from "../middleware/upload.js";
import { audit } from "../services/auditService.js";
import { pdfService } from "../services/pdfService.js";
import { communicationService } from "../services/communicationService.js";

const router = Router();

function makeCode(prefix) {
  return `${prefix}-${new Date().getFullYear()}-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
}

router.use(auth, staffOnly);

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
    res.json(reports);
  }),
);

router.post(
  "/",
  asyncRoute(async (req, res) => {
    const { patientId, testIds = [], accessPin = "123456", assignedTechnicianId } = req.body;
    if (!patientId || !testIds.length) {
      return res.status(400).json({ error: "Patient and at least one test are required" });
    }

    const reportNumber = makeCode("REP");
    const qrTokenHash = makeCode("QR");
    const accessPinHash = await bcrypt.hash(String(accessPin), 10);

    const report = await prisma.report.create({
      data: {
        reportNumber,
        qrTokenHash,
        accessPinHash,
        patientId,
        assignedTechnicianId: assignedTechnicianId || req.user.id,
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
    res.status(201).json(report);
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

    // Update each test result item
    for (const r of results) {
      if (r.id) {
        await prisma.reportTest.update({
          where: { id: r.id },
          data: {
            resultValue: r.resultValue !== undefined ? String(r.resultValue) : undefined,
            unit: r.unit,
            referenceRange: r.referenceRange,
            flag: r.flag || "NORMAL",
            technicianNote: r.technicianNote,
          },
        });
      }
    }

    const updated = await prisma.report.update({
      where: { id: report.id },
      data: { status: "PROCESSING" },
      include: {
        patient: true,
        tests: { include: { test: true } },
        assignedTechnician: { select: { id: true, name: true } },
      },
    });

    await audit(req.user.id, "UPDATE_RESULTS", "Report", report.id);
    res.json(updated);
  }),
);

router.post(
  "/:id/submit",
  asyncRoute(async (req, res) => {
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
    res.json(report);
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
    res.json(report);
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

    // Automated dispatch of published report to patient
    await communicationService.sendReportPublished({
      patient: report.patient,
      report,
    });

    res.json(report);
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
    await pdfService.generateReportPdf(res, report);
  }),
);

router.post(
  "/:id/upload",
  upload.single("reportPdf"),
  asyncRoute(async (req, res) => {
    if (!req.file) return res.status(400).json({ error: "No document attached" });

    const report = await prisma.report.update({
      where: { id: req.params.id },
      data: { pdfStorageKey: req.file.filename, status: "PUBLISHED", publishedAt: new Date() },
      include: { patient: true },
    });

    await audit(req.user.id, "UPLOAD_PDF", "Report", report.id);
    res.json(report);
  }),
);

router.get(
  "/:id/upload",
  asyncRoute(async (req, res) => {
    const report = await prisma.report.findUnique({ where: { id: req.params.id } });
    if (!report || !report.pdfStorageKey) {
      return res.status(404).json({ error: "No uploaded document found" });
    }
    const filePath = path.join(reportsDir, report.pdfStorageKey);
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: "Document file not found on disk" });
    }
    res.sendFile(filePath);
  }),
);

export default router;
