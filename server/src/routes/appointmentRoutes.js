import { Router } from "express";
import crypto from "node:crypto";
import prisma from "../config/db.js";
import { config } from "../config/env.js";
import { auth, staffOnly } from "../middleware/auth.js";
import { asyncRoute } from "../middleware/errorHandler.js";
import { audit } from "../services/auditService.js";
import { communicationService } from "../services/communicationService.js";
import { specimenService } from "../services/specimenService.js";
import { pdfService } from "../services/pdfService.js";
import { escapeHtml, makeCode, makeQrToken, sanitizeReportForStaff } from "../utils/sanitize.js";

const router = Router();

function canAccessAppointment(user, appt) {
  if (!user || !appt) return false;
  if (user.role === "ADMIN") return true;
  if (user.role === "LAB_TECHNICIAN") {
    return appt.assignedTechnicianId === user.id;
  }
  if (user.role === "PATIENT") {
    return appt.patient?.userId === user.id;
  }
  return false;
}

// ----------------------------------------------------
// Authenticated & Authorized Invoice Route
// (Admins: all, Technicians: assigned, Patients: own)
// ----------------------------------------------------
router.get(
  "/:id/invoice",
  auth,
  asyncRoute(async (req, res) => {
    const appt = await prisma.appointment.findUnique({
      where: { id: req.params.id },
      include: {
        patient: true,
        requestedTests: { include: { test: true } },
      },
    });
    if (!appt) return res.status(404).json({ error: "Appointment not found" });

    if (!canAccessAppointment(req.user, appt)) {
      return res.status(403).json({ error: "Access denied. You are not authorized to view this invoice." });
    }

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
    const grandTotalPaise = appt.paymentAmountPaise || subtotalPaise;
    const invoiceNum = `INV-${appt.id.slice(-8).toUpperCase()}`;

    const acceptsJson = req.headers.accept && req.headers.accept.includes("application/json");
    const wantsJson = req.query.format === "json" || acceptsJson;

    if (wantsJson) {
      return res.json({
        invoiceNumber: invoiceNum,
        invoiceDate: appt.createdAt,
        patient: {
          patientCode: appt.patient?.patientCode,
          fullName: appt.patient?.fullName,
          phone: appt.patient?.phone,
          email: appt.patient?.email,
          address: appt.patient?.address,
        },
        items: appt.requestedTests.map((t) => ({
          description: t.test?.name || "Diagnostic Test",
          code: t.test?.code || "TST",
          category: t.test?.category || "Pathology",
          amount: (t.test?.pricePaise || 0) / 100,
        })),
        homePickupFee: homePickupFeePaise / 100,
        subtotal: subtotalPaise / 100,
        cgst: 0,
        sgst: 0,
        grandTotal: grandTotalPaise / 100,
        paymentMethod: appt.paymentMethod,
        paymentStatus: appt.paymentStatus,
      });
    }

    // Printable HTML Tax Invoice (strictly HTML-escaped against Stored XSS)
    const isPaid = appt.paymentStatus === "PAID";
    const statusColor = isPaid ? "#059669" : "#d97706";
    const statusText = isPaid ? "✓ PAID IN FULL" : "PENDING COLLECTION";
    const nonce = crypto.randomBytes(16).toString("base64");

    const rowsHtml = appt.requestedTests
      .map(
        (t, idx) => `
        <tr style="border-bottom: 1px solid #e2e8f0; font-size: 13.5px;">
          <td style="padding: 10px 12px; color: #64748b;">${idx + 1}</td>
          <td style="padding: 10px 12px; font-weight: 600; color: #0f2b46;">${escapeHtml(t.test?.name || "Test")} <span style="font-size: 11px; color: #94a3b8; font-weight: normal;">(${escapeHtml(t.test?.code || "")})</span></td>
          <td style="padding: 10px 12px; color: #64748b;">${escapeHtml(t.test?.category || "General")}</td>
          <td style="padding: 10px 12px; color: #64748b;">999312</td>
          <td style="padding: 10px 12px; text-align: right; font-weight: 600; color: #0f2b46;">₹${((t.test?.pricePaise || 0) / 100).toFixed(2)}</td>
        </tr>`,
      )
      .join("");

    const homeFeeHtml =
      homePickupFeePaise > 0
        ? `
        <tr style="border-bottom: 1px solid #e2e8f0; font-size: 13.5px; background: #fffbeb;">
          <td style="padding: 10px 12px; color: #854d0e;">+</td>
          <td style="padding: 10px 12px; font-weight: 600; color: #854d0e;">Doorstep Phlebotomy Home Collection Fee</td>
          <td style="padding: 10px 12px; color: #854d0e;">Logistics</td>
          <td style="padding: 10px 12px; color: #854d0e;">999312</td>
          <td style="padding: 10px 12px; text-align: right; font-weight: 600; color: #854d0e;">₹${(homePickupFeePaise / 100).toFixed(2)}</td>
        </tr>`
        : "";

    res.setHeader(
      "Content-Security-Policy",
      `default-src 'none'; style-src 'unsafe-inline'; script-src 'nonce-${nonce}'; base-uri 'none'; frame-ancestors 'none'`,
    );
    res.setHeader("Cache-Control", "private, no-store");

    res.send(`<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Tax Invoice - ${escapeHtml(invoiceNum)} - Delhi Diagnostic Centre</title>
  <style>
    body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, Helvetica, Arial, sans-serif; background: #f1f5f9; margin: 0; padding: 30px 15px; color: #1e293b; }
    .invoice-card { max-width: 800px; margin: auto; background: #ffffff; border-radius: 12px; box-shadow: 0 4px 20px rgba(0,0,0,0.08); overflow: hidden; }
    .header-bar { background: linear-gradient(135deg, #087f8c 0%, #0f2b46 100%); color: white; padding: 24px 32px; display: flex; justify-content: space-between; align-items: center; }
    .header-bar h1 { margin: 0; font-size: 20px; font-weight: 700; letter-spacing: 0.5px; }
    .header-bar p { margin: 4px 0 0; font-size: 12px; opacity: 0.85; }
    .content { padding: 32px; }
    .meta-grid { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 16px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 8px; padding: 18px; margin-bottom: 24px; font-size: 13px; }
    .meta-item strong { display: block; font-size: 11px; text-transform: uppercase; color: #64748b; margin-bottom: 4px; letter-spacing: 0.5px; }
    table { width: 100%; border-collapse: collapse; margin-bottom: 24px; }
    th { background: #0f2b46; color: white; font-size: 11.5px; text-transform: uppercase; letter-spacing: 0.5px; padding: 10px 12px; text-align: left; }
    .totals-area { display: flex; justify-content: flex-end; margin-bottom: 24px; }
    .totals-box { width: 300px; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 8px; overflow: hidden; font-size: 13.5px; }
    .totals-row { display: flex; justify-content: space-between; padding: 8px 14px; color: #64748b; }
    .totals-row.grand { background: #087f8c; color: white; font-weight: 700; font-size: 15px; padding: 12px 14px; }
    .actions { display: flex; gap: 12px; justify-content: center; margin-top: 24px; }
    .btn { display: inline-flex; align-items: center; gap: 6px; padding: 10px 20px; border-radius: 8px; font-weight: 600; font-size: 13.5px; cursor: pointer; text-decoration: none; border: none; }
    .btn-primary { background: #087f8c; color: white; }
    @media print {
      body { background: white; padding: 0; }
      .invoice-card { box-shadow: none; border: none; }
      .actions { display: none; }
    }
  </style>
</head>
<body>
  <div class="invoice-card">
    <div class="header-bar">
      <div>
        <h1>${escapeHtml(config.labInfo.name.toUpperCase())}</h1>
        <p>${escapeHtml(config.labInfo.address)}</p>
        <p>Ph: ${escapeHtml(config.labInfo.phone)} | GSTIN: ${escapeHtml(config.labInfo.gstin)} | ${escapeHtml(config.labInfo.nabl)}</p>
      </div>
      <div style="text-align: right;">
        <span style="background: rgba(255,255,255,0.2); padding: 4px 10px; border-radius: 20px; font-size: 12px; font-weight: 600; letter-spacing: 0.5px;">TAX INVOICE</span>
        <div style="font-size: 15px; font-weight: bold; margin-top: 6px;">${escapeHtml(invoiceNum)}</div>
      </div>
    </div>
    <div class="content">
      <div class="meta-grid">
        <div class="meta-item">
          <strong>Billed To (Patient)</strong>
          <span style="font-weight: 600; color: #0f2b46; font-size: 14px;">${escapeHtml(appt.patient?.fullName || "Valued Patient")}</span><br>
          UHID: <code>${escapeHtml(appt.patient?.patientCode || "—")}</code><br>
          Phone: ${escapeHtml(appt.patient?.phone || "—")}<br>
          Address: ${escapeHtml(appt.patient?.address || "Walk-In")}
        </div>
        <div class="meta-item">
          <strong>Service Details</strong>
          Type: <strong>${isHome ? "Doorstep Home Pickup" : "Centre Walk-In Visit"}</strong><br>
          Date: ${escapeHtml(new Date(appt.createdAt).toLocaleDateString("en-IN"))}<br>
          Slot: ${escapeHtml(new Date(appt.scheduledAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }))}<br>
          Appt ID: <code>#${escapeHtml(appt.id.slice(-8).toUpperCase())}</code>
        </div>
        <div class="meta-item">
          <strong>Payment Summary</strong>
          Method: <strong>${escapeHtml(appt.paymentMethod || "COD")}</strong><br>
          Status: <span style="display: inline-block; padding: 3px 8px; border-radius: 4px; font-weight: 700; font-size: 12px; background: ${isPaid ? "#ecfdf5" : "#fffbeb"}; color: ${statusColor};">${statusText}</span>
        </div>
      </div>

      <table>
        <thead>
          <tr>
            <th style="width: 30px;">#</th>
            <th>Investigation / Description</th>
            <th>Category</th>
            <th>SAC Code</th>
            <th style="text-align: right;">Amount</th>
          </tr>
        </thead>
        <tbody>
          ${rowsHtml}
          ${homeFeeHtml}
        </tbody>
      </table>

      <div class="totals-area">
        <div class="totals-box">
          <div class="totals-row">
            <span>Subtotal:</span>
            <span>₹${(subtotalPaise / 100).toFixed(2)}</span>
          </div>
          <div class="totals-row">
            <span>CGST (Exempt 0%):</span>
            <span>₹0.00</span>
          </div>
          <div class="totals-row">
            <span>SGST (Exempt 0%):</span>
            <span>₹0.00</span>
          </div>
          <div class="totals-row grand">
            <span>Total Payable:</span>
            <span>₹${(grandTotalPaise / 100).toFixed(2)}</span>
          </div>
        </div>
      </div>

      <p style="font-size: 11px; color: #64748b; line-height: 1.5; margin: 0 0 20px;">
        * Note: Health care diagnostic and clinical pathology services by clinical establishments are exempt from Goods &amp; Services Tax (GST) under Notification No. 12/2017-Central Tax (Rate), Heading 9993.
      </p>

      <div style="border-top: 1px solid #e2e8f0; padding-top: 14px; display: flex; justify-content: space-between; align-items: flex-end; font-size: 11px; color: #94a3b8;">
        <div>Electronically generated invoice under Information Technology Act 2000.</div>
        <div style="text-align: right; color: #0f2b46; font-weight: 600;">Delhi Diagnostic Centre &amp; LabCare</div>
      </div>

      <div class="actions">
        <button id="print-btn" type="button" class="btn btn-primary">Print Invoice</button>
      </div>
    </div>
  </div>
  <script nonce="${nonce}">
    document.getElementById("print-btn")?.addEventListener("click", function () { window.print(); });
  </script>
</body>
</html>`);
  }),
);

// ----------------------------------------------------
// Staff-Only Protected Routes
// ----------------------------------------------------
router.use(auth, staffOnly);

router.get(
  "/",
  asyncRoute(async (req, res) => {
    const isTech = req.user.role === "LAB_TECHNICIAN";
    const where = isTech ? { assignedTechnicianId: req.user.id } : {};

    const appointments = await prisma.appointment.findMany({
      where,
      include: {
        patient: true,
        assignedTechnician: { select: { id: true, name: true, email: true } },
        requestedTests: { include: { test: true } },
      },
      orderBy: { scheduledAt: "desc" },
      take: 100,
    });
    res.json(appointments);
  }),
);

router.post(
  "/",
  asyncRoute(async (req, res) => {
    const { patientId, scheduledAt, notes, testIds = [], assignedTechnicianId } = req.body;
    if (!patientId || !scheduledAt) {
      return res.status(400).json({ error: "Patient ID and scheduled date/time are required" });
    }

    const patient = await prisma.patient.findUnique({ where: { id: patientId } });
    if (!patient) return res.status(404).json({ error: "Patient record not found" });

    let selectedTests = [];
    if (Array.isArray(testIds) && testIds.length > 0) {
      selectedTests = await prisma.test.findMany({
        where: { id: { in: testIds.map(String) } },
      });
    }

    const totalPaise = selectedTests.reduce((sum, t) => sum + t.pricePaise, 0);

    const appointment = await prisma.appointment.create({
      data: {
        patientId,
        scheduledAt: new Date(scheduledAt),
        notes: notes || "",
        assignedTechnicianId:
          req.user.role === "ADMIN" ? assignedTechnicianId || null : req.user.id,
        paymentAmountPaise: totalPaise,
        requestedTests: {
          create: selectedTests.map((t) => ({ testId: t.id })),
        },
      },
      include: {
        patient: true,
        requestedTests: { include: { test: true } },
        assignedTechnician: { select: { id: true, name: true } },
      },
    });

    await audit(req.user.id, "CREATE", "Appointment", appointment.id);
    res.status(201).json(appointment);
  }),
);

router.patch(
  "/:id",
  asyncRoute(async (req, res) => {
    const { status, scheduledAt, notes, assignedTechnicianId, paymentStatus, paymentMethod } =
      req.body;
    const existing = await prisma.appointment.findUnique({
      where: { id: req.params.id },
      include: { patient: true, requestedTests: { include: { test: true } } },
    });
    if (!existing) return res.status(404).json({ error: "Appointment not found" });

    if (req.user.role === "LAB_TECHNICIAN" && existing.assignedTechnicianId !== req.user.id) {
      return res.status(403).json({ error: "Access denied. Appointment is not assigned to you." });
    }

    const updateData = {};
    if (status) updateData.status = status;
    if (scheduledAt) updateData.scheduledAt = new Date(scheduledAt);
    if (notes !== undefined) updateData.notes = notes;
    // Only ADMIN can reassign technicians or override payment state
    if (req.user.role === "ADMIN") {
      if (assignedTechnicianId !== undefined) updateData.assignedTechnicianId = assignedTechnicianId;
      if (paymentStatus) updateData.paymentStatus = paymentStatus;
      if (paymentMethod) updateData.paymentMethod = paymentMethod;
    }

    const updated = await prisma.appointment.update({
      where: { id: req.params.id },
      data: updateData,
      include: {
        patient: true,
        assignedTechnician: { select: { id: true, name: true } },
        requestedTests: { include: { test: true } },
      },
    });

    await audit(req.user.id, "UPDATE", "Appointment", updated.id);
    res.json(updated);
  }),
);

// ----------------------------------------------------
// Specimen Barcode & Laboratory Tracking
// ----------------------------------------------------
router.patch(
  "/:id/specimen-status",
  asyncRoute(async (req, res) => {
    const { specimenStatus } = req.body;
    if (!specimenStatus || !specimenService.STAGES.includes(specimenStatus)) {
      return res.status(400).json({
        error: `Invalid specimen status. Allowed values: ${specimenService.STAGES.join(", ")}`,
      });
    }

    const appt = await prisma.appointment.findUnique({
      where: { id: req.params.id },
      include: { patient: true, requestedTests: { include: { test: true } } },
    });
    if (!appt) return res.status(404).json({ error: "Appointment not found" });

    if (req.user.role === "LAB_TECHNICIAN" && appt.assignedTechnicianId !== req.user.id) {
      return res.status(403).json({ error: "Access denied. Appointment is not assigned to you." });
    }

    const currentNotes = appt.notes || "";
    const barcodeMatch = currentNotes.match(/\[BARCODE:\s*([^\]]+)\]/);
    const barcode = barcodeMatch ? barcodeMatch[1] : specimenService.generateBarcode(appt.id);

    const updatedNotes = `${currentNotes.replace(/\[SPECIMEN_STATUS:[^\]]+\]/g, "")} [SPECIMEN_STATUS: ${specimenStatus}] [BARCODE: ${barcode}]`.trim();

    const updated = await prisma.appointment.update({
      where: { id: appt.id },
      data: { notes: updatedNotes },
      include: { patient: true, requestedTests: { include: { test: true } } },
    });

    await audit(req.user.id, "SPECIMEN_STATUS_UPDATE", "Appointment", appt.id);

    // Non-blocking sample status alert
    communicationService
      .sendSampleStatusUpdate({
        patient: appt.patient,
        appointment: appt,
        status: specimenStatus.replace(/_/g, " "),
        barcode,
      })
      .catch((err) => console.warn("Sample status notification error:", err?.message || err));

    res.json({
      success: true,
      specimenStatus,
      barcode,
      appointment: updated,
    });
  }),
);

// ----------------------------------------------------
// Convert Appointment into Clinical Report
// ----------------------------------------------------
router.post(
  "/:id/create-report",
  asyncRoute(async (req, res) => {
    const appointment = await prisma.appointment.findUnique({
      where: { id: req.params.id },
      include: {
        patient: true,
        requestedTests: { include: { test: true } },
      },
    });

    if (!appointment) return res.status(404).json({ error: "Appointment not found" });

    if (req.user.role === "LAB_TECHNICIAN" && appointment.assignedTechnicianId !== req.user.id) {
      return res.status(403).json({ error: "Access denied. Appointment is not assigned to you." });
    }

    if (!appointment.requestedTests.length) {
      return res
        .status(400)
        .json({ error: "Appointment has no requested tests to generate a report from" });
    }

    const reportNumber = makeCode("REP");
    const qrToken = makeQrToken();

    const report = await prisma.report.create({
      data: {
        reportNumber,
        qrTokenHash: qrToken,
        patientId: appointment.patientId,
        assignedTechnicianId: appointment.assignedTechnicianId || req.user.id,
        status: "DRAFT",
        tests: {
          create: appointment.requestedTests.map((rt) => ({
            testId: rt.testId,
            resultValue: "",
            unit: rt.test?.code === "CBC001" ? "g/dL" : rt.test?.code?.includes("GLU") ? "mg/dL" : "",
            referenceRange: "As per clinician",
            flag: "NORMAL",
          })),
        },
      },
      include: {
        patient: true,
        tests: { include: { test: true } },
      },
    });

    await prisma.appointment.update({
      where: { id: appointment.id },
      data: { status: "COMPLETED" },
    });

    await audit(req.user.id, "CREATE_REPORT", "Report", report.id);
    res.status(201).json(sanitizeReportForStaff(report));
  }),
);

export default router;
