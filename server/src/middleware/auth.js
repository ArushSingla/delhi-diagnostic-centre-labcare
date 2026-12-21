import jwt from "jsonwebtoken";
import prisma from "../config/db.js";
import { config } from "../config/env.js";
import { isAllowedOrigin } from "./security.js";
import {
  generateOpaqueToken,
  hashToken,
  parseCookies,
} from "../utils/authCrypto.js";

export const ACCESS_COOKIE_NAME = "labcare_access";
export const REFRESH_COOKIE_NAME = "labcare_refresh";

const ACCESS_TTL_SECONDS = 15 * 60; // 15 minutes
const REFRESH_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const MFA_TICKET_TTL_SECONDS = 5 * 60; // 5 minutes
const GOOGLE_SIGNUP_TICKET_TTL_SECONDS = 10 * 60; // 10 minutes
const UNSAFE_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export function generateAccessToken(user) {
  return jwt.sign(
    {
      id: user.id,
      email: user.email,
      role: user.role,
      name: user.name,
      tv: user.tokenVersion ?? 0,
      typ: "access",
    },
    config.jwtSecret,
    { expiresIn: ACCESS_TTL_SECONDS },
  );
}

// Keep alias for any existing callers
export const generateToken = generateAccessToken;

export function createMfaTicket(user) {
  return jwt.sign(
    {
      id: user.id,
      typ: "mfa_login",
    },
    config.jwtSecret,
    { expiresIn: MFA_TICKET_TTL_SECONDS },
  );
}

export function verifyMfaTicket(ticket) {
  const payload = jwt.verify(ticket, config.jwtSecret);
  if (payload?.typ !== "mfa_login" || !payload.id) {
    throw new Error("Invalid MFA ticket");
  }
  return payload;
}

export function createGoogleSignupTicket(identity) {
  return jwt.sign(
    {
      typ: "google_signup",
      sub: identity.sub,
      email: identity.email,
      name: identity.name,
      picture: identity.picture || null,
    },
    config.jwtSecret,
    { expiresIn: GOOGLE_SIGNUP_TICKET_TTL_SECONDS },
  );
}

export function verifyGoogleSignupTicket(ticket) {
  const payload = jwt.verify(ticket, config.jwtSecret);
  if (payload?.typ !== "google_signup" || !payload.email) {
    throw new Error("Invalid Google signup ticket");
  }
  return payload;
}

export function setAuthCookies(res, accessToken, refreshToken) {
  const base = {
    httpOnly: true,
    sameSite: "lax",
    secure: config.isProd,
    path: "/api",
  };
  res.cookie(ACCESS_COOKIE_NAME, accessToken, {
    ...base,
    maxAge: ACCESS_TTL_SECONDS * 1000,
  });
  if (refreshToken) {
    res.cookie(REFRESH_COOKIE_NAME, refreshToken, {
      ...base,
      maxAge: REFRESH_TTL_MS,
    });
  }
}

export function clearAuthCookies(res) {
  const base = {
    httpOnly: true,
    sameSite: "lax",
    secure: config.isProd,
    path: "/api",
  };
  res.clearCookie(ACCESS_COOKIE_NAME, base);
  res.clearCookie(REFRESH_COOKIE_NAME, base);
}

/**
 * Create a DB-backed rotating refresh session and set HttpOnly auth cookies.
 * Returns { token, user } (token kept for API clients using Authorization: Bearer).
 */
export async function issueAuthSession(req, res, user) {
  const accessToken = generateAccessToken(user);
  const rawRefresh = generateOpaqueToken();
  const expiresAt = new Date(Date.now() + REFRESH_TTL_MS);

  await prisma.session.create({
    data: {
      userId: user.id,
      tokenHash: hashToken(rawRefresh),
      userAgent: String(req.headers["user-agent"] || "").slice(0, 250) || null,
      ipAddress: String(req.ip || req.socket?.remoteAddress || "").slice(0, 64) || null,
      expiresAt,
    },
  });

  setAuthCookies(res, accessToken, rawRefresh);

  return {
    token: accessToken,
    expiresIn: ACCESS_TTL_SECONDS,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      emailVerified: Boolean(user.emailVerified),
      mfaEnabled: Boolean(user.mfaEnabled),
    },
  };
}

export function verifyCsrfForCookie(req, res) {
  if (!UNSAFE_METHODS.has(req.method)) return true;
  const origin = req.headers.origin;
  if (origin) {
    if (!isAllowedOrigin(origin)) {
      res.status(403).json({ error: "Cross-site request blocked (CSRF protection)." });
      return false;
    }
    return true;
  }
  const referer = req.headers.referer;
  if (referer) {
    try {
      const refOrigin = new URL(referer).origin;
      if (!isAllowedOrigin(refOrigin)) {
        res.status(403).json({ error: "Cross-site request blocked (CSRF protection)." });
        return false;
      }
    } catch {
      res.status(403).json({ error: "Invalid request origin." });
      return false;
    }
  }
  return true;
}

export async function auth(req, res, next) {
  const header = req.headers.authorization;
  let token = null;
  let fromCookie = false;

  if (header && header.startsWith("Bearer ")) {
    token = header.slice(7).trim();
  } else {
    const cookies = parseCookies(req);
    if (cookies[ACCESS_COOKIE_NAME]) {
      token = cookies[ACCESS_COOKIE_NAME];
      fromCookie = true;
    }
  }

  if (!token) {
    return res.status(401).json({ error: "Authentication token required. Please sign in." });
  }

  if (fromCookie && !verifyCsrfForCookie(req, res)) {
    return;
  }

  let payload;
  try {
    payload = jwt.verify(token, config.jwtSecret);
    if (payload.typ && payload.typ !== "access") {
      throw new Error("Invalid token type");
    }
  } catch {
    return res.status(401).json({ error: "Invalid or expired session token. Please sign in again." });
  }

  try {
    // Check live tokenVersion so password changes / logout-all immediately revoke tokens
    const dbUser = await prisma.user.findUnique({
      where: { id: payload.id },
      select: { id: true, email: true, role: true, name: true, tokenVersion: true, emailVerified: true, mfaEnabled: true },
    });
    if (!dbUser || (dbUser.tokenVersion ?? 0) !== (payload.tv ?? 0)) {
      return res.status(401).json({ error: "Session has been revoked. Please sign in again." });
    }
    req.user = {
      id: dbUser.id,
      email: dbUser.email,
      role: dbUser.role,
      name: dbUser.name,
      tokenVersion: dbUser.tokenVersion,
      emailVerified: dbUser.emailVerified,
      mfaEnabled: dbUser.mfaEnabled,
    };
    next();
  } catch (err) {
    next(err);
  }
}

export function adminOnly(req, res, next) {
  if (req.user?.role !== "ADMIN") {
    return res.status(403).json({ error: "Access denied. Administrator privileges required." });
  }
  next();
}

export function staffOnly(req, res, next) {
  if (req.user?.role !== "ADMIN" && req.user?.role !== "LAB_TECHNICIAN") {
    return res.status(403).json({ error: "Access denied. Clinical staff credentials required." });
  }
  next();
}

export function signIn(user) {
  const token = generateAccessToken(user);
  return {
    token,
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      emailVerified: Boolean(user.emailVerified),
      mfaEnabled: Boolean(user.mfaEnabled),
    },
  };
}
