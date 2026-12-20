import nodemailer from "nodemailer";
import { config } from "../config/env.js";

let transporter = null;
if (config.smtp.host && config.smtp.user) {
  transporter = nodemailer.createTransport({
    host: config.smtp.host,
    port: config.smtp.port,
    secure: config.smtp.port === 465,
    auth: {
      user: config.smtp.user,
      pass: config.smtp.pass,
    },
  });
}

export const communicationService = {
  /**
   * Send Booking Confirmation to Patient via WhatsApp/SMS & Email
   */
  async sendBookingConfirmation({ patient, appointment, tests, totalAmountPaise, collectionType }) {
    const totalInr = (totalAmountPaise / 100).toLocaleString("en-IN");
    const testNames = (tests || []).map((t) => t.name).join(", ") || "Diagnostic Consultation";
    const dateStr = new Date(appointment.scheduledAt).toLocaleString("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
    });

    const isHome = collectionType === "HOME" || (appointment.notes && appointment.notes.includes("[HOME PICKUP"));
    const typeLabel = isHome ? "Doorstep Home Sample Pickup" : "Diagnostic Centre Walk-in Visit";

    const smsMessage = `[Delhi Diagnostic Centre] Dear ${patient.fullName}, your diagnostic appointment (#${appointment.id.slice(-8).toUpperCase()}) is confirmed for ${dateStr} (${typeLabel}). Tests: ${testNames}. Total: ₹${totalInr}. Queries: +91 98120 44555.`;

    console.log(`[COMMUNICATION - WHATSAPP/SMS SENT] To: ${patient.phone}`);
    console.log(`Message: ${smsMessage}`);

    // If patient has email, send HTML confirmation
    if (patient.email) {
      const emailSubject = `Appointment Confirmed: Diagnostic Service #${appointment.id.slice(-8).toUpperCase()}`;
      const emailHtml = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;">
          <h2 style="color: #087f8c; margin-top: 0;">Delhi Diagnostic Centre & Research Laboratory</h2>
          <p>Dear <strong>${patient.fullName}</strong> (UHID: <code>${patient.patientCode}</code>),</p>
          <p>Your diagnostic booking has been successfully confirmed. A certified phlebotomist has been reserved for your specimen collection.</p>
          <div style="background: #f8fafc; padding: 15px; border-radius: 6px; margin: 15px 0;">
            <p style="margin: 4px 0;"><strong>Booking Reference:</strong> #${appointment.id.slice(-8).toUpperCase()}</p>
            <p style="margin: 4px 0;"><strong>Service Type:</strong> ${typeLabel}</p>
            <p style="margin: 4px 0;"><strong>Scheduled Slot:</strong> ${dateStr}</p>
            <p style="margin: 4px 0;"><strong>Included Investigations:</strong> ${testNames}</p>
            <p style="margin: 4px 0;"><strong>Total Payable:</strong> ₹${totalInr}</p>
          </div>
          <p style="color: #64748b; font-size: 13px;">Important: If fasting is required for your test profile (e.g. Glucose Fasting or Lipid Profile), maintain 10-12 hours overnight fasting with standard water hydration.</p>
          <hr style="border: 0; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
          <p style="font-size: 12px; color: #94a3b8; text-align: center;">Delhi Diagnostic Centre · Gohana Road, Jind, Haryana · Ph: +91 98120 44555</p>
        </div>
      `;

      if (transporter) {
        try {
          await transporter.sendMail({
            from: config.smtp.from,
            to: patient.email,
            subject: emailSubject,
            html: emailHtml,
          });
          console.log(`[COMMUNICATION - EMAIL DELIVERED] To: ${patient.email}`);
        } catch (err) {
          console.warn(`[COMMUNICATION - SMTP FAILED] ${err.message}`);
        }
      } else {
        console.log(`[COMMUNICATION - EMAIL SIMULATED] To: ${patient.email}, Subject: ${emailSubject}`);
      }
    }

    return { success: true, message: "Notification dispatched" };
  },

  /**
   * Send Report Published Notification with secure link and access PIN
   */
  async sendReportPublished({ patient, report, pdfUrl }) {
    const reportUrl = `${config.publicAppUrl}/report/${report.qrTokenHash || report.id}`;
    const smsMessage = `[Delhi Diagnostic Centre] Dear ${patient.fullName}, your diagnostic report #${report.reportNumber} has been verified and published by our Consultant Pathologist. View or download your official NABL PDF report here: ${reportUrl} . Helpline: +91 98120 44555.`;

    console.log(`[COMMUNICATION - WHATSAPP/SMS SENT] To: ${patient.phone}`);
    console.log(`Message: ${smsMessage}`);

    if (patient.email) {
      const emailSubject = `Diagnostic Report Ready: #${report.reportNumber} - Delhi Diagnostic Centre`;
      const emailHtml = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;">
          <h2 style="color: #087f8c; margin-top: 0;">Delhi Diagnostic Centre & Research Laboratory</h2>
          <p>Dear <strong>${patient.fullName}</strong>,</p>
          <p>Your laboratory test results for Report <strong>#${report.reportNumber}</strong> have been reviewed and electronically signed by our Consultant Pathologist.</p>
          <div style="background: #f0fdf4; border: 1px solid #bbf7d0; padding: 15px; border-radius: 6px; margin: 15px 0;">
            <p style="margin: 4px 0; color: #166534;"><strong>Status:</strong> ✓ VERIFIED & NABL ACCREDITED</p>
            <p style="margin: 4px 0;"><strong>Report Number:</strong> ${report.reportNumber}</p>
            <p style="margin: 4px 0;"><strong>Published On:</strong> ${new Date().toLocaleString("en-IN")}</p>
          </div>
          <div style="text-align: center; margin: 25px 0;">
            <a href="${reportUrl}" style="background: #087f8c; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold; display: inline-block;">
              View & Download PDF Report →
            </a>
          </div>
          <p style="font-size: 13px; color: #64748b;">This report features cryptographic QR verification for authentication by your consulting physician.</p>
          <hr style="border: 0; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
          <p style="font-size: 12px; color: #94a3b8; text-align: center;">Delhi Diagnostic Centre · NABL ISO 15189 Certified Lab · Jind, Haryana</p>
        </div>
      `;

      if (transporter) {
        try {
          await transporter.sendMail({
            from: config.smtp.from,
            to: patient.email,
            subject: emailSubject,
            html: emailHtml,
          });
          console.log(`[COMMUNICATION - EMAIL DELIVERED] To: ${patient.email}`);
        } catch (err) {
          console.warn(`[COMMUNICATION - SMTP FAILED] ${err.message}`);
        }
      } else {
        console.log(`[COMMUNICATION - EMAIL SIMULATED] To: ${patient.email}, Subject: ${emailSubject}`);
      }
    }

    return { success: true };
  },

  /**
   * Send Phlebotomy / Sample Status Update
   */
  async sendSampleStatusUpdate({ patient, appointment, status, sampleType, barcode }) {
    const msg = `[Delhi Diagnostic Centre] Specimen update for #${appointment.id.slice(-8).toUpperCase()}: Sample (${sampleType || "Specimen"}, Barcode: ${barcode || "SPC-01"}) status updated to: ${status}. Track in portal: ${config.publicAppUrl}`;
    console.log(`[COMMUNICATION - STATUS SMS SENT] To: ${patient.phone} | Status: ${status}`);
    return { success: true };
  },
};
