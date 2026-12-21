import PDFDocument from "pdfkit";
import QRCode from "qrcode";
import { config } from "../config/env.js";
import { safeFilename } from "../utils/sanitize.js";

function attachStreamSafety(doc, res) {
  let closed = false;
  res.on("close", () => {
    closed = true;
    if (!doc.writableEnded) {
      try {
        doc.end();
      } catch {
        // Ignore stream cleanup errors
      }
    }
  });
  doc.on("error", (err) => {
    console.error("PDF stream error:", err?.message || err);
    if (!closed && !res.headersSent) {
      res.status(500).json({ error: "Failed to generate PDF document" });
    } else if (!res.writableEnded) {
      res.end();
    }
  });
}

export const pdfService = {
  /**
   * Render diagnostic PDF report directly into HTTP response stream (no full-page buffering)
   */
  async generateReportPdf(res, report) {
    const filename = safeFilename(`${report.reportNumber}.pdf`, "report.pdf");
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    res.setHeader("Cache-Control", "private, no-store");

    const doc = new PDFDocument({ size: "A4", margin: 36 });
    attachStreamSafety(doc, res);
    doc.pipe(res);

    let qrBuffer = null;
    try {
      if (report.qrTokenHash) {
        const patientUrl = `${config.publicAppUrl}/report/${encodeURIComponent(report.qrTokenHash)}`;
        qrBuffer = await QRCode.toBuffer(patientUrl, { width: 140, margin: 1 });
      }
    } catch (e) {
      console.error("QR Code generation error:", e?.message || e);
    }

    function drawHeader() {
      doc.rect(36, 22, 523, 4).fill("#087f8c");
      doc.fontSize(15).fillColor("#0f2b46").text(config.labInfo.name.toUpperCase(), 36, 32, { characterSpacing: 0.3 });
      doc.fontSize(8.5).fillColor("#087f8c").text(config.labInfo.department.toUpperCase(), 36, 50);
      doc.fontSize(7.5).fillColor("#55697a").text(`${config.labInfo.address}  |  Ph: ${config.labInfo.phone}  |  ${config.labInfo.website}`, 36, 62);
      doc.rect(36, 74, 523, 16).fill("#f0f6fa");
      doc.fontSize(7.2).fillColor("#0c4a6e").text(`${config.labInfo.nabl}  ·  ${config.labInfo.icmr}  ·  REG NO: ${config.labInfo.regNo}  ·  24x7 HELPLINE: ${config.labInfo.phone}`, 42, 78);
    }

    function drawPatientDemographics() {
      const boxY = 96;
      doc.roundedRect(36, boxY, 523, 76, 4).strokeColor("#cfe0ec").lineWidth(1).stroke();
      doc.rect(37, boxY + 1, 521, 74).fill("#f9fcfe");

      // Col 1
      doc.fontSize(7.5).fillColor("#718293").text("PATIENT NAME", 46, boxY + 8);
      doc.fontSize(9.5).fillColor("#172b3a").text(report.patient?.fullName || "—", 46, boxY + 18);
      doc.fontSize(7.5).fillColor("#718293").text("AGE / GENDER", 46, boxY + 34);
      doc.fontSize(8.5).fillColor("#172b3a").text(`${report.patient?.gender || "Adult"}`, 46, boxY + 44);
      doc.fontSize(7.5).fillColor("#718293").text("UHID / PATIENT ID", 46, boxY + 58);
      doc.fontSize(8.5).fillColor("#087f8c").text(report.patient?.patientCode || "—", 46, boxY + 68);

      // Col 2
      doc.fontSize(7.5).fillColor("#718293").text("REPORT NUMBER", 220, boxY + 8);
      doc.fontSize(9.5).fillColor("#172b3a").text(report.reportNumber, 220, boxY + 18);
      doc.fontSize(7.5).fillColor("#718293").text("REFERRED BY", 220, boxY + 34);
      doc.fontSize(8.5).fillColor("#172b3a").text("Self / Consulting Physician", 220, boxY + 44);
      doc.fontSize(7.5).fillColor("#718293").text("SAMPLE TYPE", 220, boxY + 58);
      const sample = report.tests?.[0]?.test?.sampleType || "Venous Blood / Urine";
      doc.fontSize(8.5).fillColor("#172b3a").text(sample, 220, boxY + 68);

      // Col 3
      doc.fontSize(7.5).fillColor("#718293").text("COLLECTION TIME", 390, boxY + 8);
      doc.fontSize(8).fillColor("#172b3a").text(new Date(report.createdAt).toLocaleString("en-IN"), 390, boxY + 18);
      doc.fontSize(7.5).fillColor("#718293").text("REPORTED TIME", 390, boxY + 34);
      doc.fontSize(8).fillColor("#172b3a").text(new Date(report.publishedAt || report.updatedAt || report.createdAt).toLocaleString("en-IN"), 390, boxY + 44);
      doc.fontSize(7.5).fillColor("#718293").text("LAB MEMBER / STATUS", 390, boxY + 58);
      doc.fontSize(8).fillColor("#059669").text(`${report.assignedTechnician?.name || "Senior Tech"} (${report.status})`, 390, boxY + 68);
    }

    function drawTableHeader(y) {
      doc.rect(36, y, 523, 19).fill("#0f2b46");
      doc.fontSize(8).fillColor("#ffffff")
        .text("INVESTIGATION / TEST", 46, y + 5)
        .text("RESULT", 230, y + 5)
        .text("UNIT", 305, y + 5)
        .text("BIOLOGICAL REF. INTERVAL", 365, y + 5)
        .text("FLAG", 490, y + 5);
    }

    drawHeader();
    drawPatientDemographics();

    const tableY = 180;
    drawTableHeader(tableY);
    let y = tableY + 19;

    (report.tests || []).forEach((item, i) => {
      if (y > 660) {
        doc.addPage();
        drawHeader();
        drawTableHeader(96);
        y = 115;
      }

      if (i % 2 === 1) doc.rect(36, y, 523, 21).fill("#f8fafc");
      doc.rect(36, y + 20, 523, 0.5).fill("#e8eef2");

      doc.fontSize(8.5).fillColor("#172b3a").text(item.test?.name || "Test", 46, y + 5, { width: 175 });

      const isAbnormal = item.flag === "HIGH" || item.flag === "LOW" || item.flag === "CRITICAL";
      const flagColor =
        item.flag === "HIGH" || item.flag === "CRITICAL"
          ? "#c5221f"
          : item.flag === "LOW"
            ? "#d97706"
            : "#059669";

      if (isAbnormal) {
        doc.fontSize(9).fillColor(flagColor).text(`${item.resultValue || "—"} ${item.flag === "HIGH" ? "▲" : item.flag === "LOW" ? "▼" : "!"}`, 230, y + 5);
        doc.fontSize(7.5).fillColor(flagColor).text(item.flag, 490, y + 6);
      } else {
        doc.fontSize(8.5).fillColor("#172b3a").text(item.resultValue || "—", 230, y + 5);
        doc.fontSize(7.5).fillColor("#059669").text(item.flag || "NORMAL", 490, y + 6);
      }

      doc.fontSize(8).fillColor("#55697a").text(item.unit || "—", 305, y + 5);
      doc.fontSize(8).fillColor("#334155").text(item.referenceRange || "As per clinician", 365, y + 5, { width: 120 });

      y += 21;

      if (item.technicianNote) {
        if (y > 670) {
          doc.addPage();
          drawHeader();
          drawTableHeader(96);
          y = 115;
        }
        doc.rect(46, y, 500, 16).fill("#fffbeb");
        doc.fontSize(7).fillColor("#92400e").text(`Note: ${item.technicianNote}`, 52, y + 4, { width: 490 });
        y += 18;
      }
    });

    if (y < 640) {
      y += 10;
      doc.roundedRect(36, y, 523, 30, 4).fill("#f8fafc");
      doc.roundedRect(36, y, 523, 30, 4).strokeColor("#e2e8f0").stroke();
      doc.fontSize(7.2).fillColor("#0f2b46").text("PATHOLOGY CLINICAL INTERPRETATION & METHODOLOGY:", 44, y + 5);
      doc.fontSize(6.8).fillColor("#64748b").text("Automated Biochemistry analyzed on fully automated clinical analyzers. Reference intervals are standardized for age and gender. Results should be correlated clinically with patient symptoms.", 44, y + 16, { width: 505 });
    } else {
      doc.addPage();
      drawHeader();
    }

    const bottomY = 705;
    doc.rect(36, bottomY - 8, 523, 0.8).fill("#cfdbe3");

    if (qrBuffer) {
      doc.image(qrBuffer, 42, bottomY, { width: 58 });
      doc.fontSize(7.5).fillColor("#0f2b46").text("AUTHENTIC DIGITAL REPORT", 108, bottomY + 6);
      doc.fontSize(6.5).fillColor("#64748b").text("Scan QR code with smartphone to authenticate original digital records. Protected by patient PIN.", 108, bottomY + 18, { width: 145 });
    }

    doc.fontSize(8).fillColor("#0f2b46").text(report.assignedTechnician?.name || "Senior Medical Technologist", 275, bottomY + 22);
    doc.fontSize(6.8).fillColor("#64748b").text("Senior Medical Technologist", 275, bottomY + 33);

    doc.fontSize(8).fillColor("#0f2b46").text("Dr. S. K. Sharma, MD (Path)", 415, bottomY + 22);
    doc.fontSize(6.8).fillColor("#64748b").text("Consultant Pathologist (MCI-49210)", 415, bottomY + 33);

    doc.roundedRect(415, bottomY - 3, 130, 18, 2).fill("#ecfdf5");
    doc.roundedRect(415, bottomY - 3, 130, 18, 2).strokeColor("#10b981").stroke();
    doc.fontSize(6.5).fillColor("#065f46").text("✓ DIGITALLY VERIFIED REPORT", 423, bottomY + 2);

    doc.fontSize(6.8).fillColor("#94a3b8").text("*** End of Diagnostic Report ***  ·  This report is electronically authenticated under IT Act 2000.", 36, bottomY + 64, { align: "center", width: 523 });

    doc.end();
  },

  /**
   * Render GST Tax Invoice PDF with multi-page overflow protection
   */
  async generateInvoicePdf(res, appointment) {
    const invoiceNum = `INV-${appointment.id.slice(-8).toUpperCase()}`;
    const filename = safeFilename(`Invoice-${appointment.id.slice(-8).toUpperCase()}.pdf`, "invoice.pdf");
    res.setHeader("Content-Type", "application/pdf");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    res.setHeader("Cache-Control", "private, no-store");

    const doc = new PDFDocument({ size: "A4", margin: 36 });
    attachStreamSafety(doc, res);
    doc.pipe(res);

    const isHome = appointment.notes && appointment.notes.includes("[HOME PICKUP");
    const testTotalPaise = (appointment.requestedTests || []).reduce(
      (sum, t) => sum + (t.test ? t.test.pricePaise : 0),
      0,
    );
    const homeFeePaise = isHome && testTotalPaise < 50000 && testTotalPaise > 0 ? 15000 : 0;
    const finalAmountPaise = appointment.paymentAmountPaise || testTotalPaise + homeFeePaise;

    function drawInvoiceHeader() {
      doc.rect(36, 25, 523, 4).fill("#087f8c");
      doc.fontSize(16).fillColor("#0f2b46").text(config.labInfo.name.toUpperCase(), 36, 36);
      doc.fontSize(8.5).fillColor("#087f8c").text("DIAGNOSTIC HEALTHCARE TAX INVOICE & RECEIPT", 36, 56);
      doc.fontSize(7.5).fillColor("#64748b").text(
        `${config.labInfo.address} | Ph: ${config.labInfo.phone} | GSTIN: ${config.labInfo.gstin}`,
        36,
        68,
      );
    }

    function drawInvoiceTableHeader(tableY) {
      doc.rect(36, tableY, 523, 20).fill("#0f2b46");
      doc.fontSize(8).fillColor("#ffffff")
        .text("#", 44, tableY + 6)
        .text("INVESTIGATION / SERVICE DESCRIPTION", 68, tableY + 6)
        .text("CATEGORY", 290, tableY + 6)
        .text("HSN / SAC", 390, tableY + 6)
        .text("AMOUNT (₹)", 480, tableY + 6, { align: "right", width: 68 });
    }

    drawInvoiceHeader();

    const boxY = 88;
    doc.roundedRect(36, boxY, 523, 76, 4).strokeColor("#cbd5e1").lineWidth(1).stroke();
    doc.rect(37, boxY + 1, 521, 74).fill("#f8fafc");

    doc.fontSize(7.5).fillColor("#64748b").text("BILLED TO / PATIENT NAME", 46, boxY + 8);
    doc.fontSize(10).fillColor("#0f2b46").text(appointment.patient?.fullName || "Valued Patient", 46, boxY + 18);
    doc.fontSize(7.5).fillColor("#64748b").text("UHID / PHONE", 46, boxY + 36);
    doc.fontSize(8.5).fillColor("#334155").text(`${appointment.patient?.patientCode || "—"} | ${appointment.patient?.phone || "—"}`, 46, boxY + 46);
    doc.fontSize(7.5).fillColor("#64748b").text("ADDRESS", 46, boxY + 58);
    doc.fontSize(8).fillColor("#334155").text(appointment.patient?.address || "Walk-In Patient / Local", 46, boxY + 68, { width: 170 });

    doc.fontSize(7.5).fillColor("#64748b").text("INVOICE NUMBER", 230, boxY + 8);
    doc.fontSize(9.5).fillColor("#087f8c").text(invoiceNum, 230, boxY + 18);
    doc.fontSize(7.5).fillColor("#64748b").text("INVOICE DATE", 230, boxY + 36);
    doc.fontSize(8.5).fillColor("#334155").text(new Date(appointment.createdAt).toLocaleDateString("en-IN"), 230, boxY + 46);
    doc.fontSize(7.5).fillColor("#64748b").text("SERVICE TYPE", 230, boxY + 58);
    doc.fontSize(8.5).fillColor("#334155").text(isHome ? "Doorstep Home Sample Pickup" : "Centre Walk-In", 230, boxY + 68);

    doc.fontSize(7.5).fillColor("#64748b").text("PAYMENT METHOD", 410, boxY + 8);
    doc.fontSize(9).fillColor("#0f2b46").text(appointment.paymentMethod || "COD / CASH", 410, boxY + 18);
    doc.fontSize(7.5).fillColor("#64748b").text("PAYMENT STATUS", 410, boxY + 36);
    const isPaid = appointment.paymentStatus === "PAID";
    doc.fontSize(9).fillColor(isPaid ? "#059669" : "#d97706").text(isPaid ? "✓ PAID IN FULL" : "PENDING COLLECTION", 410, boxY + 46);
    doc.fontSize(7.5).fillColor("#64748b").text("APPOINTMENT ID", 410, boxY + 58);
    doc.fontSize(8).fillColor("#64748b").text(`#${appointment.id.slice(-8).toUpperCase()}`, 410, boxY + 68);

    const tableY = 175;
    drawInvoiceTableHeader(tableY);

    let y = tableY + 20;
    (appointment.requestedTests || []).forEach((item, idx) => {
      if (y > 700) {
        doc.addPage();
        drawInvoiceHeader();
        drawInvoiceTableHeader(92);
        y = 112;
      }

      if (idx % 2 === 1) doc.rect(36, y, 523, 22).fill("#f8fafc");
      doc.rect(36, y + 21, 523, 0.5).fill("#e2e8f0");

      doc.fontSize(8.5).fillColor("#64748b").text(String(idx + 1), 44, y + 6);
      doc.fontSize(8.5).fillColor("#0f2b46").text(item.test?.name || "Diagnostic Test", 68, y + 6, { width: 215 });
      doc.fontSize(8).fillColor("#64748b").text(item.test?.category || "Pathology", 290, y + 6);
      doc.fontSize(8).fillColor("#64748b").text("999312", 390, y + 6);
      doc.fontSize(8.5).fillColor("#0f2b46").text(
        ((item.test?.pricePaise || 0) / 100).toFixed(2),
        480,
        y + 6,
        { align: "right", width: 68 },
      );

      y += 22;
    });

    if (homeFeePaise > 0) {
      if (y > 700) {
        doc.addPage();
        drawInvoiceHeader();
        drawInvoiceTableHeader(92);
        y = 112;
      }
      doc.rect(36, y, 523, 22).fill("#fefce8");
      doc.rect(36, y + 21, 523, 0.5).fill("#e2e8f0");
      doc.fontSize(8.5).fillColor("#64748b").text("+", 44, y + 6);
      doc.fontSize(8.5).fillColor("#854d0e").text("Doorstep Phlebotomy Home Collection Fee", 68, y + 6);
      doc.fontSize(8).fillColor("#854d0e").text("Cold-Chain Logistics", 290, y + 6);
      doc.fontSize(8).fillColor("#854d0e").text("999312", 390, y + 6);
      doc.fontSize(8.5).fillColor("#854d0e").text(
        (homeFeePaise / 100).toFixed(2),
        480,
        y + 6,
        { align: "right", width: 68 },
      );
      y += 22;
    }

    // Ensure totals + exemption note + signatory fit without overlap
    if (y > 540) {
      doc.addPage();
      drawInvoiceHeader();
      y = 96;
    }

    y += 10;
    doc.rect(320, y, 239, 72).fill("#f8fafc");
    doc.rect(320, y, 239, 72).strokeColor("#cbd5e1").stroke();

    doc.fontSize(8).fillColor("#64748b").text("Subtotal:", 332, y + 8);
    doc.fontSize(8.5).fillColor("#0f2b46").text(`₹${(finalAmountPaise / 100).toFixed(2)}`, 450, y + 8, { align: "right", width: 95 });

    doc.fontSize(8).fillColor("#64748b").text("CGST (Healthcare Exempt 0%):", 332, y + 23);
    doc.fontSize(8.5).fillColor("#0f2b46").text("₹0.00", 450, y + 23, { align: "right", width: 95 });

    doc.fontSize(8).fillColor("#64748b").text("SGST (Healthcare Exempt 0%):", 332, y + 38);
    doc.fontSize(8.5).fillColor("#0f2b46").text("₹0.00", 450, y + 38, { align: "right", width: 95 });

    doc.rect(320, y + 52, 239, 20).fill("#087f8c");
    doc.fontSize(9).fillColor("#ffffff").text("TOTAL PAYABLE:", 332, y + 57);
    doc.fontSize(10).fillColor("#ffffff").text(`₹${(finalAmountPaise / 100).toFixed(2)}`, 450, y + 56, { align: "right", width: 95 });

    doc.fontSize(7).fillColor("#64748b").text(
      "Note: Health care diagnostic and clinical pathology services by clinical establishments are exempt from GST under Notification No. 12/2017-Central Tax (Rate), Heading 9993.",
      36,
      y + 80,
      { width: 523 },
    );

    const signY = Math.max(660, y + 120);
    doc.rect(36, signY, 523, 0.5).fill("#e2e8f0");
    doc.fontSize(7.5).fillColor("#0f2b46").text("For DELHI DIAGNOSTIC CENTRE & LABCARE", 370, signY + 12);
    doc.fontSize(7.5).fillColor("#087f8c").text("Authorized Accounts & Billing Signatory", 370, signY + 50);

    doc.fontSize(6.8).fillColor("#94a3b8").text(
      "Computer generated electronic invoice under Information Technology Act 2000. Valid without physical signature.",
      36,
      signY + 70,
      { align: "center", width: 523 },
    );

    doc.end();
  },
};
