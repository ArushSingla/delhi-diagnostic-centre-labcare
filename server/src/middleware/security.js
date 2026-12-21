import helmet from "helmet";
import cors from "cors";
import rateLimit from "express-rate-limit";
import zlib from "node:zlib";
import { config } from "../config/env.js";
import { parseOrigins } from "../utils/sanitize.js";

const allowedOrigins = new Set(parseOrigins(config.clientOrigin, config.publicAppUrl));

export function isAllowedOrigin(origin) {
  if (!origin) return true;
  const normalized = origin.replace(/\/+$/, "");

  if (allowedOrigins.has(normalized)) {
    return true;
  }

  // In non-production, also allow localhost / 127.0.0.1 dev servers on any port
  if (!config.isProd) {
    try {
      const url = new URL(normalized);
      if (
        (url.protocol === "http:" || url.protocol === "https:") &&
        (url.hostname === "localhost" || url.hostname === "127.0.0.1")
      ) {
        return true;
      }
    } catch {
      return false;
    }
  }

  return false;
}

// Strict Helmet security headers with API-safe CSP
export const securityHeaders = helmet({
  contentSecurityPolicy: {
    useDefaults: true,
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'", "https://accounts.google.com", "https://checkout.razorpay.com"],
      styleSrc: ["'self'", "'unsafe-inline'", "https://accounts.google.com"],
      imgSrc: ["'self'", "data:", "blob:", "https://lh3.googleusercontent.com", "https://cdn.razorpay.com"],
      fontSrc: ["'self'", "data:"],
      connectSrc: ["'self'", "https://accounts.google.com", "https://api.razorpay.com", "https://lumberjack.razorpay.com", ...allowedOrigins],
      frameSrc: ["'self'", "https://accounts.google.com", "https://api.razorpay.com", "https://checkout.razorpay.com"],
      objectSrc: ["'none'"],
      frameAncestors: ["'none'"],
      baseUri: ["'self'"],
    },
  },
  crossOriginEmbedderPolicy: false,
  crossOriginOpenerPolicy: { policy: "same-origin-allow-popups" },
  crossOriginResourcePolicy: { policy: "same-site" },
});

// Strict allowlist CORS handler (never reflects arbitrary origins with credentials)
export const corsHandler = cors({
  origin: (origin, callback) => {
    if (isAllowedOrigin(origin)) {
      return callback(null, true);
    }
    return callback(null, false);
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

// Lightweight built-in gzip compression middleware (no extra npm dependency)
export function compressResponse(req, res, next) {
  const acceptEncoding = req.headers["accept-encoding"] || "";
  if (!acceptEncoding.includes("gzip") || req.method === "HEAD") {
    return next();
  }

  const origSend = res.send.bind(res);
  res.send = (body) => {
    if (res.headersSent || body === undefined || body === null) {
      return origSend(body);
    }
    if (res.getHeader("Content-Encoding")) {
      return origSend(body);
    }

    const contentType = String(res.getHeader("Content-Type") || "");
    const compressible =
      contentType.includes("json") ||
      contentType.includes("text/") ||
      contentType.includes("javascript") ||
      contentType.includes("svg") ||
      typeof body === "string";

    if (!compressible) {
      return origSend(body);
    }

    const buf = Buffer.isBuffer(body)
      ? body
      : typeof body === "string"
        ? Buffer.from(body)
        : Buffer.from(JSON.stringify(body));

    if (buf.length < 1024) {
      return origSend(body);
    }

    zlib.gzip(buf, (err, compressed) => {
      if (err || res.headersSent) {
        return origSend(body);
      }
      res.setHeader("Content-Encoding", "gzip");
      res.setHeader("Vary", "Accept-Encoding");
      res.setHeader("Content-Length", String(compressed.length));
      if (!res.getHeader("Content-Type") && typeof body === "object" && !Buffer.isBuffer(body)) {
        res.setHeader("Content-Type", "application/json; charset=utf-8");
      }
      res.end(compressed);
    });
    return res;
  };
  next();
}

// General API rate limiter (excludes lightweight liveness probe)
export const apiRateLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: config.isProd ? 300 : 1500,
  standardHeaders: true,
  legacyHeaders: false,
  skip: (req) => req.path === "/health",
  message: { error: "Too many requests. Please wait a few moments before trying again." },
});

// Strict rate limiter for Authentication endpoints
export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many login attempts. Please wait 15 minutes before trying again." },
});

// Extra-strict rate limiter for Password Reset endpoints (prevents email/code abuse)
export const passwordResetRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: config.isProd ? 10 : 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many password reset requests. Please wait 15 minutes before trying again." },
});

// Rate limiter for unauthenticated public booking / payment endpoints
export const publicBookingRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: config.isProd ? 20 : 100,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many booking requests. Please wait a few minutes and try again." },
});

// Rate limiter for file uploads (prevents storage abuse)
export const uploadRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: config.isProd ? 15 : 80,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many file uploads. Please wait 15 minutes before uploading again." },
});

// Rate limiter for public report PIN / verification attempts (prevents PIN brute force)
export const publicReportRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: config.isProd ? 50 : 150,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many verification attempts. Please try again later." },
});

// Rate limiter for AI explanation / assistant endpoints
export const aiRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: config.isProd ? 15 : 60,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "AI assistant rate limit reached. Please wait before trying again." },
});
