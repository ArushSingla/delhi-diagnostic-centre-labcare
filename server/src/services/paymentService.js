import crypto from "node:crypto";
import { config } from "../config/env.js";
import prisma from "../config/db.js";
import { audit } from "./auditService.js";

function isDummyGatewayConfig() {
  return (
    !config.razorpayKeyId ||
    !config.razorpayKeySecret ||
    config.razorpayKeyId.includes("your_key_id") ||
    config.razorpayKeySecret.includes("your_secret_key")
  );
}

export const paymentService = {
  /**
   * Create Razorpay Payment Order
   */
  async createOrder({ amountPaise, currency = "INR", receipt, notes = {} }) {
    if (!Number.isFinite(amountPaise) || amountPaise <= 0) {
      const err = new Error("Invalid payment amount");
      err.statusCode = 400;
      throw err;
    }

    if (isDummyGatewayConfig()) {
      if (config.isProd) {
        const err = new Error("Online payment gateway is not configured on this server.");
        err.statusCode = 503;
        throw err;
      }
      // Mock order strictly for local development/demo when production keys aren't configured
      const mockOrderId = `order_mock_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`;
      return {
        id: mockOrderId,
        amount: Math.round(amountPaise),
        currency,
        receipt,
        status: "created",
        isMock: true,
      };
    }

    const authHeader = `Basic ${Buffer.from(
      `${config.razorpayKeyId}:${config.razorpayKeySecret}`,
    ).toString("base64")}`;

    const res = await fetch("https://api.razorpay.com/v1/orders", {
      method: "POST",
      headers: {
        Authorization: authHeader,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        amount: Math.round(amountPaise),
        currency,
        receipt: String(receipt || "rcpt").slice(0, 40),
        notes,
      }),
      signal: AbortSignal.timeout(10000),
    });

    if (!res.ok) {
      const errBody = await res.json().catch(() => ({}));
      const err = new Error(
        errBody.error?.description || "Failed to initialize Razorpay payment order",
      );
      err.statusCode = 502;
      throw err;
    }

    return await res.json();
  },

  /**
   * Verify Payment Signature (HMAC-SHA256) — fails closed when secret is unset
   */
  verifySignature({ orderId, paymentId, signature }) {
    if (!orderId || !paymentId || !signature) return false;

    if (!config.razorpayKeySecret || config.razorpayKeySecret.includes("your_secret_key")) {
      return false;
    }

    const generated = crypto
      .createHmac("sha256", config.razorpayKeySecret)
      .update(`${orderId}|${paymentId}`)
      .digest("hex");

    const a = Buffer.from(generated);
    const b = Buffer.from(String(signature));
    if (a.length !== b.length) return false;
    return crypto.timingSafeEqual(a, b);
  },

  /**
   * Process Verified Payment & Reconcile Appointment (validates DB amount match)
   */
  async reconcilePayment({ appointmentId, paymentId, orderId, amountPaise, method = "ONLINE" }) {
    const existing = await prisma.appointment.findUnique({
      where: { id: appointmentId },
      include: { patient: true },
    });
    if (!existing) {
      const err = new Error("Appointment not found");
      err.statusCode = 404;
      throw err;
    }

    // Reject amount tampering if DB already has an authoritative amount
    if (
      existing.paymentAmountPaise > 0 &&
      Number.isFinite(amountPaise) &&
      Math.round(amountPaise) !== existing.paymentAmountPaise
    ) {
      const err = new Error("Verified payment amount does not match the appointment total");
      err.statusCode = 400;
      throw err;
    }

    const updated = await prisma.appointment.update({
      where: { id: appointmentId },
      data: {
        paymentMethod: method,
        paymentStatus: "PAID",
        paymentGatewayPaymentId: paymentId,
        paymentGatewayOrderId: orderId,
        paymentUpdatedAt: new Date(),
        status: "CONFIRMED",
      },
      include: { patient: true },
    });

    await audit(updated.patient?.userId || null, "PAYMENT_RECONCILED", "Appointment", appointmentId);
    return updated;
  },

  /**
   * Handle Razorpay Webhook Event — fails closed & verifies HMAC over raw request bytes
   */
  async handleWebhook({ rawBody, body, signature }) {
    if (!config.razorpayWebhookSecret) {
      const err = new Error("Webhook secret is not configured");
      err.statusCode = 503;
      throw err;
    }

    if (!signature || !rawBody || !Buffer.isBuffer(rawBody)) {
      const err = new Error("Invalid Razorpay webhook signature");
      err.statusCode = 400;
      throw err;
    }

    const expected = crypto
      .createHmac("sha256", config.razorpayWebhookSecret)
      .update(rawBody)
      .digest("hex");

    const a = Buffer.from(expected);
    const b = Buffer.from(String(signature));
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      const err = new Error("Invalid Razorpay webhook signature");
      err.statusCode = 401;
      throw err;
    }

    const event = body?.event;
    const payment = body?.payload?.payment?.entity;

    if (event === "payment.captured" && payment) {
      const orderId = payment.order_id;
      const paymentId = payment.id;
      const amount = payment.amount;

      if (orderId && paymentId) {
        const appt = await prisma.appointment.findFirst({
          where: { paymentGatewayOrderId: orderId },
        });

        if (appt && appt.paymentStatus !== "PAID") {
          await this.reconcilePayment({
            appointmentId: appt.id,
            paymentId,
            orderId,
            amountPaise: amount,
            method: payment.method ? String(payment.method).toUpperCase() : "ONLINE",
          });
        }
      }
    }

    return { received: true };
  },
};
