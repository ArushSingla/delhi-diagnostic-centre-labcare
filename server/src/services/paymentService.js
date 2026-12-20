import crypto from "node:crypto";
import { config } from "../config/env.js";
import prisma from "../config/db.js";
import { audit } from "./auditService.js";

export const paymentService = {
  /**
   * Create Razorpay Payment Order
   */
  async createOrder({ amountPaise, currency = "INR", receipt, notes = {} }) {
    const isDummyKey =
      !config.razorpayKeyId ||
      !config.razorpayKeySecret ||
      config.razorpayKeyId.includes("your_key_id") ||
      config.razorpayKeySecret.includes("your_secret_key");

    if (isDummyKey) {
      // Mock order for development/demo testing when production keys aren't configured
      const mockOrderId = `order_mock_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`;
      return {
        id: mockOrderId,
        amount: amountPaise,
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
        receipt: receipt.slice(0, 40),
        notes,
      }),
    });

    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error?.description || "Failed to initialize Razorpay payment order");
    }

    return await res.json();
  },

  /**
   * Verify Payment Signature (HMAC-SHA256)
   */
  verifySignature({ orderId, paymentId, signature }) {
    if (!config.razorpayKeySecret) {
      // If no secret, accept in dev/mock environment
      return true;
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
   * Process Verified Payment & Reconcile Appointment
   */
  async reconcilePayment({ appointmentId, paymentId, orderId, amountPaise, method = "ONLINE" }) {
    const updated = await prisma.appointment.update({
      where: { id: appointmentId },
      data: {
        paymentMethod: method,
        paymentStatus: "PAID",
        paymentAmountPaise: amountPaise,
        paymentGatewayPaymentId: paymentId,
        paymentGatewayOrderId: orderId,
        paymentUpdatedAt: new Date(),
        status: "CONFIRMED",
      },
      include: { patient: true },
    });

    await audit(updated.patientId, "PAYMENT_RECONCILED", "Appointment", appointmentId);
    return updated;
  },

  /**
   * Handle Razorpay Webhook Event
   */
  async handleWebhook({ body, signature }) {
    if (config.razorpayWebhookSecret) {
      const expected = crypto
        .createHmac("sha256", config.razorpayWebhookSecret)
        .update(JSON.stringify(body))
        .digest("hex");

      const a = Buffer.from(expected);
      const b = Buffer.from(String(signature || ""));
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        throw new Error("Invalid Razorpay webhook signature");
      }
    }

    const event = body.event;
    const payment = body.payload?.payment?.entity;

    if (event === "payment.captured" && payment) {
      const orderId = payment.order_id;
      const paymentId = payment.id;
      const amount = payment.amount;

      const appt = await prisma.appointment.findFirst({
        where: { paymentGatewayOrderId: orderId },
      });

      if (appt) {
        await this.reconcilePayment({
          appointmentId: appt.id,
          paymentId,
          orderId,
          amountPaise: amount,
          method: payment.method ? payment.method.toUpperCase() : "ONLINE",
        });
      }
    }

    return { received: true };
  },
};
