import crypto from "node:crypto";
import { config } from "../config/env.js";

const GOOGLE_CERTS_URL = "https://www.googleapis.com/oauth2/v3/certs";
const GOOGLE_ISSUERS = new Set(["https://accounts.google.com", "accounts.google.com"]);

let _jwksCache = { keys: [], expiresAt: 0 };

async function getGoogleJwks() {
  if (_jwksCache.keys.length && Date.now() < _jwksCache.expiresAt) {
    return _jwksCache.keys;
  }

  const res = await fetch(GOOGLE_CERTS_URL, {
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) {
    throw new Error("Unable to fetch Google signing certificates");
  }

  const data = await res.json();
  if (!Array.isArray(data?.keys) || !data.keys.length) {
    throw new Error("Google signing certificates response was empty");
  }

  // Respect Cache-Control max-age if present (default 1 hour)
  const cc = res.headers.get("cache-control") || "";
  const match = cc.match(/max-age=(\d+)/i);
  const ttlSec = match ? Math.min(Number(match[1]), 6 * 3600) : 3600;

  _jwksCache = {
    keys: data.keys,
    expiresAt: Date.now() + ttlSec * 1000,
  };
  return _jwksCache.keys;
}

/**
 * Cryptographically verify a Google Identity Services ID token (JWT RS256).
 * Returns verified identity { sub, email, name, picture } or throws an Error with statusCode.
 */
export async function verifyGoogleIdToken(idToken) {
  if (!config.googleClientId) {
    const err = new Error("Google Sign-In is not configured on this server (missing GOOGLE_CLIENT_ID).");
    err.statusCode = 503;
    throw err;
  }

  if (!idToken || typeof idToken !== "string") {
    const err = new Error("Google credential token is required");
    err.statusCode = 400;
    throw err;
  }

  const parts = idToken.split(".");
  if (parts.length !== 3) {
    const err = new Error("Malformed Google ID token");
    err.statusCode = 401;
    throw err;
  }

  const [headerB64, payloadB64, sigB64] = parts;
  let header;
  let payload;
  try {
    header = JSON.parse(Buffer.from(headerB64, "base64url").toString("utf8"));
    payload = JSON.parse(Buffer.from(payloadB64, "base64url").toString("utf8"));
  } catch {
    const err = new Error("Invalid Google ID token encoding");
    err.statusCode = 401;
    throw err;
  }

  if (header?.alg !== "RS256" || !header?.kid) {
    const err = new Error("Unsupported Google ID token algorithm");
    err.statusCode = 401;
    throw err;
  }

  let keys = await getGoogleJwks();
  let jwk = keys.find((k) => k.kid === header.kid);
  if (!jwk) {
    // Force refresh once in case Google rotated signing keys
    _jwksCache.expiresAt = 0;
    keys = await getGoogleJwks();
    jwk = keys.find((k) => k.kid === header.kid);
  }
  if (!jwk) {
    const err = new Error("Unknown Google signing key");
    err.statusCode = 401;
    throw err;
  }

  const publicKey = crypto.createPublicKey({ key: jwk, format: "jwk" });
  const signatureOk = crypto.verify(
    "RSA-SHA256",
    Buffer.from(`${headerB64}.${payloadB64}`, "utf8"),
    publicKey,
    Buffer.from(sigB64, "base64url"),
  );
  if (!signatureOk) {
    const err = new Error("Invalid Google ID token signature");
    err.statusCode = 401;
    throw err;
  }

  const now = Math.floor(Date.now() / 1000);
  if (!GOOGLE_ISSUERS.has(payload?.iss)) {
    const err = new Error("Invalid Google ID token issuer");
    err.statusCode = 401;
    throw err;
  }
  if (payload?.aud !== config.googleClientId) {
    const err = new Error("Google ID token audience mismatch");
    err.statusCode = 401;
    throw err;
  }
  if (typeof payload?.exp !== "number" || payload.exp < now) {
    const err = new Error("Google ID token has expired");
    err.statusCode = 401;
    throw err;
  }
  if (!payload?.email || payload?.email_verified !== true) {
    const err = new Error("Google account email is not verified");
    err.statusCode = 401;
    throw err;
  }

  return {
    sub: payload.sub,
    email: String(payload.email).toLowerCase().trim(),
    name: String(payload.name || payload.email.split("@")[0]).trim(),
    picture: payload.picture || null,
  };
}
