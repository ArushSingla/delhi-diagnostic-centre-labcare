import crypto from "node:crypto";
import { config } from "../config/env.js";

/**
 * Escape HTML special characters to prevent XSS / HTML injection
 */
export function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Escape a CSV cell value and neutralize formula injection (=, +, -, @, tab, CR)
 */
export function csvCell(value) {
  let str = String(value ?? "");
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  return `"${str.replace(/"/g, '""')}"`;
}

/**
 * Generate a cryptographically secure human-readable code (e.g. PAT-2026-A1B2C3D4)
 */
export function makeCode(prefix) {
  const rand = crypto.randomBytes(4).toString("hex").toUpperCase();
  return `${prefix}-${new Date().getFullYear()}-${rand}`;
}

/**
 * Generate a cryptographically secure QR verification token
 */
export function makeQrToken() {
  return `QR-${crypto.randomBytes(16).toString("hex").toUpperCase()}`;
}

/**
 * Generate a cryptographically secure 6-digit numeric access PIN
 */
export function makeAccessPin() {
  return String(crypto.randomInt(100000, 1000000));
}

/**
 * Sanitize a Content-Disposition download filename
 */
export function safeFilename(name, fallback = "document.pdf") {
  const cleaned = String(name || "")
    .replace(/[^A-Za-z0-9._-]/g, "_")
    .replace(/_{2,}/g, "_")
    .slice(0, 100);
  return cleaned || fallback;
}

/**
 * Mask PII (email/phone) for safe operational logging
 */
export function maskPhone(phone) {
  const s = String(phone || "");
  if (s.length <= 4) return "***";
  return `${"*".repeat(Math.max(0, s.length - 4))}${s.slice(-4)}`;
}

export function maskEmail(email) {
  const s = String(email || "");
  const at = s.indexOf("@");
  if (at <= 1) return "***";
  return `${s[0]}***${s.slice(at)}`;
}

/**
 * Strip sensitive hash fields from Report API responses
 */
export function sanitizeReportForPublic(report) {
  if (!report) return report;
  const { accessPinHash, qrTokenHash, ...rest } = report;
  return rest;
}

export function sanitizeReportForStaff(report) {
  if (!report) return report;
  const { accessPinHash, qrTokenHash, ...rest } = report;
  return {
    ...rest,
    hasAccessPin: Boolean(accessPinHash),
    shareToken: qrTokenHash || null,
  };
}

/**
 * Sign a short-lived HMAC session token bound to a specific report ID
 */
export function signReportSessionToken(reportId, ttlSeconds = 15 * 60) {
  const exp = Math.floor(Date.now() / 1000) + ttlSeconds;
  const payload = Buffer.from(JSON.stringify({ rid: reportId, exp })).toString("base64url");
  const sig = crypto
    .createHmac("sha256", config.jwtSecret)
    .update(`rpt_sess.${payload}`)
    .digest("base64url");
  return `rpt_sess_${payload}.${sig}`;
}

/**
 * Verify a report session token and ensure it matches the requested reportId
 */
export function verifyReportSessionToken(token, expectedReportId) {
  if (!token || typeof token !== "string" || !token.startsWith("rpt_sess_")) {
    return false;
  }
  const body = token.slice("rpt_sess_".length);
  const dot = body.indexOf(".");
  if (dot <= 0) return false;

  const payload = body.slice(0, dot);
  const sig = body.slice(dot + 1);
  const expectedSig = crypto
    .createHmac("sha256", config.jwtSecret)
    .update(`rpt_sess.${payload}`)
    .digest("base64url");

  const a = Buffer.from(sig);
  const b = Buffer.from(expectedSig);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return false;
  }

  try {
    const parsed = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    if (!parsed || parsed.rid !== expectedReportId) return false;
    if (typeof parsed.exp !== "number" || parsed.exp < Math.floor(Date.now() / 1000)) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Parse a comma-separated origin list cleanly
 */
export function parseOrigins(...values) {
  const set = new Set();
  for (const val of values) {
    if (!val) continue;
    for (const item of String(val).split(",")) {
      const trimmed = item.trim().replace(/\/+$/, "");
      if (trimmed) set.add(trimmed);
    }
  }
  return Array.from(set);
}
