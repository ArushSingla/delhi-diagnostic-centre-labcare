import nodemailer from "nodemailer";
import { config } from "../config/env.js";
import { escapeHtml, maskEmail, maskPhone } from "../utils/sanitize.js";

let transporter = null;
if (config.smtp.host && config.smtp.user) {
  transporter = nodemailer.createTransport({
    host: config.smtp.host,
    port: config.smtp.port,
    secure: config.smtp.port === 465,
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 10000,
    auth: {
      user: config.smtp.user,
      pass: config.smtp.pass,
    },
  });
}

async function sendMailNow({ to, subject, html }) {
  if (!transporter) {
    console.log(`[COMMUNICATION - EMAIL SIMULATED] To: ${maskEmail(to)}`);
    return { ok: false, error: "SMTP is not configured on the server (missing SMTP_HOST or SMTP_USER)." };
  }
  try {
    await transporter.sendMail({
      from: config.smtp.from,
      to,
      subject,
      html,
    });
    console.log(`[COMMUNICATION - EMAIL DELIVERED] To: ${maskEmail(to)}`);
    return { ok: true };
  } catch (err) {
    console.warn(`[COMMUNICATION - SMTP FAILED] To: ${maskEmail(to)} | ${err.message}`);
    return {
      ok: false,
      error: `SMTP error: ${err.code || err.responseCode || "SEND_FAILED"} — ${String(err.message || "").slice(0, 120)}`,
    };
  }
}

function sendMailAsync({ to, subject, html }) {
  if (!transporter) {
    console.log(`[COMMUNICATION - EMAIL SIMULATED] To: ${maskEmail(to)}`);
    return;
  }
  setImmediate(() => {
    transporter
      .sendMail({
        from: config.smtp.from,
        to,
        subject,
        html,
      })
      .then(() => {
        console.log(`[COMMUNICATION - EMAIL DELIVERED] To: ${maskEmail(to)}`);
      })
      .catch((err) => {
        console.warn(`[COMMUNICATION - SMTP FAILED] To: ${maskEmail(to)} | ${err.message}`);
      });
  });
}

export const communicationService = {
  /**
   * Queue booking confirmation notification (non-blocking, HTML-escaped, PII-redacted logs)
   */
  async sendBookingConfirmation({ patient, appointment, tests, totalAmountPaise, collectionType }) {
    const totalInr = (totalAmountPaise / 100).toLocaleString("en-IN");
    const testNames = (tests || []).map((t) => t.name).join(", ") || "Diagnostic Consultation";
    const dateStr = new Date(appointment.scheduledAt).toLocaleString("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
    });

    const isHome =
      collectionType === "HOME" || (appointment.notes && appointment.notes.includes("[HOME PICKUP"));
    const typeLabel = isHome ? "Doorstep Home Sample Pickup" : "Diagnostic Centre Walk-in Visit";
    const bookingRef = appointment.id.slice(-8).toUpperCase();

    console.log(
      `[COMMUNICATION - BOOKING SMS QUEUED] To: ${maskPhone(patient.phone)} | Ref: #${bookingRef}`,
    );

    if (patient.email) {
      const emailSubject = `Appointment Confirmed: Diagnostic Service #${bookingRef}`;
      const emailHtml = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;">
          <h2 style="color: #087f8c; margin-top: 0;">Delhi Diagnostic Centre &amp; Research Laboratory</h2>
          <p>Dear <strong>${escapeHtml(patient.fullName)}</strong> (UHID: <code>${escapeHtml(patient.patientCode)}</code>),</p>
          <p>Your diagnostic booking has been successfully received. A certified phlebotomist has been reserved for your specimen collection.</p>
          <div style="background: #f8fafc; padding: 15px; border-radius: 6px; margin: 15px 0;">
            <p style="margin: 4px 0;"><strong>Booking Reference:</strong> #${escapeHtml(bookingRef)}</p>
            <p style="margin: 4px 0;"><strong>Service Type:</strong> ${escapeHtml(typeLabel)}</p>
            <p style="margin: 4px 0;"><strong>Scheduled Slot:</strong> ${escapeHtml(dateStr)}</p>
            <p style="margin: 4px 0;"><strong>Included Investigations:</strong> ${escapeHtml(testNames)}</p>
            <p style="margin: 4px 0;"><strong>Total Payable:</strong> ₹${escapeHtml(totalInr)}</p>
          </div>
          <p style="color: #64748b; font-size: 13px;">Important: If fasting is required for your test profile (e.g. Glucose Fasting or Lipid Profile), maintain 10-12 hours overnight fasting with standard water hydration.</p>
          <hr style="border: 0; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
          <p style="font-size: 12px; color: #94a3b8; text-align: center;">Delhi Diagnostic Centre · Gohana Road, Jind, Haryana · Ph: +91 93068 48671</p>
        </div>
      `;

      sendMailAsync({ to: patient.email, subject: emailSubject, html: emailHtml });
    }

    return { success: true, message: "Notification queued" };
  },

  /**
   * Queue Report Published notification (non-blocking, HTML-escaped, PII-redacted logs)
   */
  async sendReportPublished({ patient, report }) {
    const token = report.qrTokenHash;
    const reportUrl = token
      ? `${config.publicAppUrl}/report/${encodeURIComponent(token)}`
      : config.publicAppUrl;

    console.log(
      `[COMMUNICATION - REPORT SMS QUEUED] To: ${maskPhone(patient.phone)} | Report: #${report.reportNumber}`,
    );

    if (patient.email) {
      const emailSubject = `Diagnostic Report Ready: #${report.reportNumber} - Delhi Diagnostic Centre`;
      const emailHtml = `
        <div style="font-family: Arial, sans-serif; max-width: 600px; margin: auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;">
          <h2 style="color: #087f8c; margin-top: 0;">Delhi Diagnostic Centre &amp; Research Laboratory</h2>
          <p>Dear <strong>${escapeHtml(patient.fullName)}</strong>,</p>
          <p>Your laboratory test results for Report <strong>#${escapeHtml(report.reportNumber)}</strong> have been reviewed and electronically signed by our Consultant Pathologist.</p>
          <div style="background: #f0fdf4; border: 1px solid #bbf7d0; padding: 15px; border-radius: 6px; margin: 15px 0;">
            <p style="margin: 4px 0; color: #166534;"><strong>Status:</strong> ✓ VERIFIED &amp; NABL ACCREDITED</p>
            <p style="margin: 4px 0;"><strong>Report Number:</strong> ${escapeHtml(report.reportNumber)}</p>
            <p style="margin: 4px 0;"><strong>Published On:</strong> ${escapeHtml(new Date().toLocaleString("en-IN"))}</p>
          </div>
          <div style="text-align: center; margin: 25px 0;">
            <a href="${escapeHtml(reportUrl)}" style="background: #087f8c; color: #ffffff; padding: 12px 24px; text-decoration: none; border-radius: 6px; font-weight: bold; display: inline-block;">
              View &amp; Download PDF Report →
            </a>
          </div>
          <p style="font-size: 13px; color: #64748b;">This report features QR verification and requires your patient access PIN for viewing.</p>
          <hr style="border: 0; border-top: 1px solid #e2e8f0; margin: 20px 0;" />
          <p style="font-size: 12px; color: #94a3b8; text-align: center;">Delhi Diagnostic Centre · NABL ISO 15189 Certified Lab · Jind, Haryana</p>
        </div>
      `;

      sendMailAsync({ to: patient.email, subject: emailSubject, html: emailHtml });
    }

    return { success: true };
  },

  /**
   * Queue Phlebotomy / Sample Status Update (PII-redacted log)
   */
  async sendSampleStatusUpdate({ patient, appointment, status }) {
    console.log(
      `[COMMUNICATION - STATUS SMS QUEUED] To: ${maskPhone(patient.phone)} | Ref: #${appointment.id.slice(-8).toUpperCase()} | Status: ${status}`,
    );
    return { success: true };
  },

  /**
   * Send email verification or password reset OTP (never logs the OTP code itself)
   */
  async sendAuthCodeEmail({ to, name, purpose, code }) {
    const isReset = purpose === "PASSWORD_RESET";
    const subject = isReset
      ? "Password Reset Code - Delhi Diagnostic Centre"
      : "Verify Your Email Address - Delhi Diagnostic Centre";
    const heading = isReset ? "Reset Your Password" : "Verify Your Email Address";
    const lead = isReset
      ? "Use the one-time code below to reset your LabCare account password. This code expires in 15 minutes."
      : "Use the one-time code below to verify your email address. This code expires in 15 minutes.";

    const html = `
      <div style="font-family: Arial, sans-serif; max-width: 560px; margin: auto; padding: 20px; border: 1px solid #e2e8f0; border-radius: 8px;">
        <h2 style="color: #087f8c; margin-top: 0;">${escapeHtml(heading)}</h2>
        <p>Hello <strong>${escapeHtml(name || "User")}</strong>,</p>
        <p>${escapeHtml(lead)}</p>
        <div style="background: #f0f9ff; border: 1px solid #bae6fd; padding: 16px; border-radius: 8px; text-align: center; margin: 20px 0;">
          <span style="font-size: 28px; letter-spacing: 6px; font-weight: 800; color: #0f2b46;">${escapeHtml(code)}</span>
        </div>
        <p style="font-size: 12.5px; color: #64748b;">If you did not request this, you can safely ignore this email.</p>
      </div>
    `;

    console.log(`[COMMUNICATION - AUTH OTP ${purpose} QUEUED] To: ${maskEmail(to)}`);
    const result = await sendMailNow({ to, subject, html });
    return { success: Boolean(result?.ok), error: result?.error };
  },
};
