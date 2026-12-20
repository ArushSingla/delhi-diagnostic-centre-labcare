import helmet from "helmet";
import cors from "cors";
import rateLimit from "express-rate-limit";
import { config } from "../config/env.js";

// Helmet with relaxed CSP for PDF generation and local assets
export const securityHeaders = helmet({
  contentSecurityPolicy: false,
  crossOriginEmbedderPolicy: false,
});

// Dynamic CORS configuration allowing localhost, 127.0.0.1, LAN IPs and configured domain
export const corsHandler = cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (e.g. mobile apps, curl, server-to-server)
    if (!origin) return callback(null, true);

    // In development, accept localhost and local private IPs
    if (process.env.NODE_ENV !== "production") {
      return callback(null, true);
    }

    const allowed = [config.clientOrigin, config.publicAppUrl].filter(Boolean);
    if (allowed.includes(origin) || allowed.includes("*")) {
      return callback(null, true);
    }

    // Fallback: accept if domain matches
    try {
      const url = new URL(origin);
      if (url.hostname === "localhost" || url.hostname === "127.0.0.1") {
        return callback(null, true);
      }
    } catch {
      // Ignore invalid URL
    }

    return callback(null, true);
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: [
    "Content-Type",
    "Authorization",
    "X-Requested-With",
    "x-razorpay-signature",
    "Accept",
  ],
});

// General API rate limiter (generous in development, 1000 requests per 5 min)
export const apiRateLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: process.env.NODE_ENV === "production" ? 300 : 1500,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many requests. Please wait a few moments before trying again." },
});

// Strict rate limiter for Authentication endpoints to prevent brute force
export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: process.env.NODE_ENV === "production" ? 30 : 150,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many login attempts. Please wait 15 minutes before trying again." },
});
