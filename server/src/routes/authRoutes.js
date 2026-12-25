import { Router } from "express";
import crypto from "node:crypto";
import dns from "node:dns/promises";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import prisma from "../config/db.js";
import { config } from "../config/env.js";
import {
  auth,
  issueAuthSession,
  clearAuthCookies,
  verifyCsrfForCookie,
  createMfaTicket,
  verifyMfaTicket,
  createGoogleSignupTicket,
  verifyGoogleSignupTicket,
  REFRESH_COOKIE_NAME,
} from "../middleware/auth.js";
import { authRateLimiter, passwordResetRateLimiter } from "../middleware/security.js";
import { asyncRoute } from "../middleware/errorHandler.js";
import { audit } from "../services/auditService.js";
import { communicationService } from "../services/communicationService.js";
import { makeCode } from "../utils/sanitize.js";
import {
  hashToken,
  generateOtp,
  parseCookies,
  validatePasswordStrength,
  generateTotpSecret,
  buildOtpAuthUri,
  encryptSecret,
  decryptSecret,
  verifyTotp,
} from "../utils/authCrypto.js";
import { verifyGoogleIdToken } from "../utils/googleAuth.js";

const router = Router();

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_MS = 15 * 60 * 1000;
const OTP_TTL_MS = 15 * 60 * 1000;
const PHONE_REGEX = /^\d{10}$/;
const ADDRESS_REGEX = /^\s*(\S+(?:\s+\S+){0,99})?\s*$/;

async function createAndSendOtp(user, purpose) {
  const code = generateOtp();
  // Invalidate prior unused OTPs for same user + purpose
  await prisma.verificationToken.updateMany({
    where: { userId: user.id, purpose, consumedAt: null },
    data: { consumedAt: new Date() },
  });
  await prisma.verificationToken.create({
    data: {
      userId: user.id,
      purpose,
      codeHash: hashToken(code),
      expiresAt: new Date(Date.now() + OTP_TTL_MS),
    },
  });
  await communicationService.sendAuthCodeEmail({
    to: user.email,
    name: user.name,
    purpose,
    code,
  });
}

async function consumeValidOtp(userId, purpose, code) {
  const clean = String(code || "").trim();
  if (!/^\d{6}$/.test(clean)) return false;

  const tokenRow = await prisma.verificationToken.findFirst({
    where: {
      userId,
      purpose,
      codeHash: hashToken(clean),
      consumedAt: null,
      expiresAt: { gt: new Date() },
    },
    orderBy: { createdAt: "desc" },
  });
  if (!tokenRow) return false;

  await prisma.verificationToken.update({
    where: { id: tokenRow.id },
    data: { consumedAt: new Date() },
  });
  return true;
}

// ----------------------------------------------------
// Public Auth Config (safe public client settings only)
// ----------------------------------------------------
router.get("/config", (_req, res) => {
  res.json({
    googleEnabled: Boolean(config.googleClientId),
    googleClientId: config.googleClientId || null,
  });
});

// ----------------------------------------------------
// Google OAuth 2.0 Sign-In (verifies Google ID token cryptographically)
// ----------------------------------------------------
router.post(
  "/google",
  authRateLimiter,
  asyncRoute(async (req, res) => {
    const { credential } = req.body;
    const identity = await verifyGoogleIdToken(credential);

    let user = await prisma.user.findUnique({
      where: { email: identity.email },
    });

    if (user) {
      if (user.lockedUntil && user.lockedUntil > new Date()) {
        const mins = Math.ceil((user.lockedUntil.getTime() - Date.now()) / 60000);
        return res.status(423).json({
          error: `Account temporarily locked. Try again in ${mins} minute(s).`,
        });
      }

      if (!user.emailVerified) {
        user = await prisma.user.update({
          where: { id: user.id },
          data: { emailVerified: true, failedLoginAttempts: 0, lockedUntil: null },
        });
      }

      // Honor MFA if the user enabled 2FA on their account
      if (user.mfaEnabled && user.mfaSecret) {
        return res.json({
          mfaRequired: true,
          mfaTicket: createMfaTicket(user),
          message: "Enter the 6-digit code from your authenticator app.",
        });
      }
    } else {
      // New Google email — require completing the new patient registration form first
      const googleSignupTicket = createGoogleSignupTicket(identity);
      return res.json({
        registrationRequired: true,
        googleSignupTicket,
        profile: {
          email: identity.email,
          name: identity.name,
          picture: identity.picture || null,
        },
        message: "Please complete your patient details to create your account and sign in.",
      });
    }

    await audit(user.id, "LOGIN_GOOGLE", "User", user.id);
    const session = await issueAuthSession(req, res, user);
    res.json(session);
  }),
);

// ----------------------------------------------------
// Complete Google OAuth Registration (creates Patient + User after form submit)
// ----------------------------------------------------
router.post(
  "/google/complete",
  authRateLimiter,
  asyncRoute(async (req, res) => {
    const {
      googleSignupTicket,
      fullName,
      phone,
      gender,
      dateOfBirth,
      age,
      address,
    } = req.body;

    if (!googleSignupTicket) {
      return res.status(400).json({ error: "Google verification session is missing. Please try Sign in with Google again." });
    }

    let identity;
    try {
      identity = verifyGoogleSignupTicket(googleSignupTicket);
    } catch {
      return res.status(401).json({ error: "Google verification expired. Please click Continue with Google again." });
    }

    const cleanName = String(fullName || identity.name || "").trim();
    const cleanPhone = String(phone || "").trim();
    const cleanGender = ["Male", "Female", "Other"].includes(gender) ? gender : "";
    const rawAddress = address ? String(address).trim() : "";

    if (cleanName.length < 2) {
      return res.status(400).json({ error: "Please enter your full name." });
    }
    if (!PHONE_REGEX.test(cleanPhone)) {
      return res.status(400).json({ error: "Phone number must be exactly 10 digits." });
    }
    if (rawAddress && !ADDRESS_REGEX.test(rawAddress)) {
      return res.status(400).json({ error: "Address must not exceed 100 words." });
    }
    const cleanAddress = rawAddress ? rawAddress.slice(0, 1500) : null;
    if (!cleanGender) {
      return res.status(400).json({ error: "Please select your gender." });
    }

    let parsedDob = null;
    if (dateOfBirth) {
      const d = new Date(dateOfBirth);
      if (Number.isNaN(d.getTime()) || d > new Date()) {
        return res.status(400).json({ error: "Please enter a valid date of birth." });
      }
      parsedDob = d;
    } else if (age !== undefined && age !== null && String(age).trim() !== "") {
      const numAge = Number(age);
      if (!Number.isFinite(numAge) || numAge < 0 || numAge > 125) {
        return res.status(400).json({ error: "Please enter a valid age between 0 and 125." });
      }
      const birthYear = new Date().getFullYear() - Math.floor(numAge);
      parsedDob = new Date(`${birthYear}-01-01T00:00:00.000Z`);
    }

    const existing = await prisma.user.findUnique({ where: { email: identity.email } });
    if (existing) {
      return res.status(409).json({
        error: "An account with this Google email already exists. Please sign in normally.",
      });
    }

    const randomPasswordHash = await bcrypt.hash(crypto.randomBytes(32).toString("hex"), 12);
    const user = await prisma.$transaction(async (tx) => {
      const u = await tx.user.create({
        data: {
          email: identity.email,
          name: cleanName,
          passwordHash: randomPasswordHash,
          role: "PATIENT",
          emailVerified: true,
        },
      });
      await tx.patient.create({
        data: {
          patientCode: makeCode("PAT"),
          fullName: cleanName,
          phone: cleanPhone,
          email: identity.email,
          gender: cleanGender,
          dateOfBirth: parsedDob,
          address: cleanAddress,
          userId: u.id,
        },
      });
      return u;
    });

    await audit(user.id, "REGISTER_GOOGLE", "User", user.id);
    const session = await issueAuthSession(req, res, user);
    res.status(201).json(session);
  }),
);

// ----------------------------------------------------
// Login (with lockout, MFA challenge, HttpOnly cookies + rotating session)
// ----------------------------------------------------
router.post(
  "/login",
  authRateLimiter,
  asyncRoute(async (req, res) => {
    const { email, password, totpCode } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: "Email address and password are required" });
    }

    const user = await prisma.user.findUnique({
      where: { email: String(email).toLowerCase().trim() },
    });
    if (!user) {
      return res.status(401).json({ error: "Invalid email address or password" });
    }

    if (user.lockedUntil && user.lockedUntil > new Date()) {
      const mins = Math.ceil((user.lockedUntil.getTime() - Date.now()) / 60000);
      return res.status(423).json({
        error: `Account temporarily locked due to repeated failed attempts. Try again in ${mins} minute(s).`,
      });
    }

    const matches = await bcrypt.compare(String(password), user.passwordHash);
    if (!matches) {
      const attempts = (user.failedLoginAttempts || 0) + 1;
      const shouldLock = attempts >= MAX_FAILED_ATTEMPTS;
      await prisma.user.update({
        where: { id: user.id },
        data: {
          failedLoginAttempts: shouldLock ? 0 : attempts,
          lockedUntil: shouldLock ? new Date(Date.now() + LOCKOUT_MS) : null,
        },
      });
      await audit(user.id, shouldLock ? "ACCOUNT_LOCKED" : "LOGIN_FAILED", "User", user.id);
      if (shouldLock) {
        return res.status(423).json({
          error: "Too many failed login attempts. Account locked for 15 minutes.",
        });
      }
      return res.status(401).json({ error: "Invalid email address or password" });
    }

    // Reset lockout counters on correct password
    if (user.failedLoginAttempts > 0 || user.lockedUntil) {
      await prisma.user.update({
        where: { id: user.id },
        data: { failedLoginAttempts: 0, lockedUntil: null },
      });
    }

    // Enforce TOTP MFA if enabled
    if (user.mfaEnabled && user.mfaSecret) {
      if (!totpCode) {
        return res.status(200).json({
          mfaRequired: true,
          mfaTicket: createMfaTicket(user),
          message: "Enter the 6-digit code from your authenticator app.",
        });
      }
      const secret = decryptSecret(user.mfaSecret);
      if (!secret || !verifyTotp(secret, totpCode)) {
        await audit(user.id, "MFA_LOGIN_FAILED", "User", user.id);
        return res.status(401).json({ error: "Invalid authenticator code" });
      }
    }

    // Enforce email verification on Sign In for patient accounts (non-demo)
    if (
      user.role === "PATIENT" &&
      !user.emailVerified &&
      !user.email.endsWith("@labcare.local")
    ) {
      await createAndSendOtp(user, "EMAIL_VERIFY").catch((err) =>
        console.warn("Email verification OTP dispatch failed:", err?.message || err),
      );
      return res.status(200).json({
        emailVerificationRequired: true,
        email: user.email,
        message: "Please verify your email address. We sent a 6-digit code to your email.",
      });
    }

    await audit(user.id, "LOGIN", "User", user.id);
    const session = await issueAuthSession(req, res, user);
    res.json(session);
  }),
);

// Complete MFA login challenge using 5-minute mfaTicket + 6-digit TOTP
router.post(
  "/mfa/verify-login",
  authRateLimiter,
  asyncRoute(async (req, res) => {
    const { mfaTicket, totpCode } = req.body;
    if (!mfaTicket || !totpCode) {
      return res.status(400).json({ error: "MFA ticket and 6-digit authenticator code are required" });
    }

    let payload;
    try {
      payload = verifyMfaTicket(String(mfaTicket));
    } catch {
      return res.status(401).json({ error: "MFA challenge expired or invalid. Please sign in again." });
    }

    const user = await prisma.user.findUnique({ where: { id: payload.id } });
    if (!user || !user.mfaEnabled || !user.mfaSecret) {
      return res.status(401).json({ error: "MFA is not active for this account" });
    }

    const secret = decryptSecret(user.mfaSecret);
    if (!secret || !verifyTotp(secret, totpCode)) {
      await audit(user.id, "MFA_LOGIN_FAILED", "User", user.id);
      return res.status(401).json({ error: "Invalid authenticator code" });
    }

    await audit(user.id, "LOGIN_MFA", "User", user.id);
    const session = await issueAuthSession(req, res, user);
    res.json(session);
  }),
);

// ----------------------------------------------------
// Register (strict password policy, email OTP verified, allows shared phone)
// ----------------------------------------------------
router.post(
  "/register",
  authRateLimiter,
  asyncRoute(async (req, res) => {
    const { email, password, name, phone, gender, address, emailToken } = req.body;
    if (!email || !password || !name || !phone) {
      return res.status(400).json({
        error: "Full name, mobile phone number, email and password are required",
      });
    }

    const pwError = validatePasswordStrength(password);
    if (pwError) {
      return res.status(400).json({ error: pwError });
    }

    const cleanEmail = String(email).toLowerCase().trim();
    const cleanPhone = String(phone).trim();
    const rawAddress = address ? String(address).trim() : "";

    if (!PHONE_REGEX.test(cleanPhone)) {
      return res.status(400).json({ error: "Phone number must be exactly 10 digits." });
    }
    if (rawAddress && !ADDRESS_REGEX.test(rawAddress)) {
      return res.status(400).json({ error: "Address must not exceed 100 words." });
    }

    // Verify inline email OTP token
    if (!emailToken) {
      return res.status(400).json({ error: "Please verify your email address with OTP before creating an account." });
    }
    try {
      const payload = jwt.verify(emailToken, config.jwtSecret);
      if (payload?.typ !== "email_verified" || payload?.email !== cleanEmail) {
        return res.status(400).json({ error: "Email verification does not match. Please verify your email again." });
      }
    } catch {
      return res.status(400).json({ error: "Email verification expired. Please request a new OTP." });
    }

    const existing = await prisma.user.findUnique({ where: { email: cleanEmail } });
    if (existing) {
      return res.status(409).json({
        error: "An account with this email address already exists. Please sign in.",
      });
    }

    const passwordHash = await bcrypt.hash(String(password), 12);

    const user = await prisma.$transaction(async (tx) => {
      const u = await tx.user.create({
        data: {
          email: cleanEmail,
          passwordHash,
          name: String(name).trim(),
          role: "PATIENT",
          emailVerified: true,
        },
      });

      await tx.patient.create({
        data: {
          patientCode: makeCode("PAT"),
          fullName: String(name).trim(),
          phone: cleanPhone,
          email: cleanEmail,
          gender: gender || "Other",
          address: address ? String(address).trim() : null,
          userId: u.id,
        },
      });

      return u;
    });

    await audit(user.id, "REGISTER", "User", user.id);
    const session = await issueAuthSession(req, res, user);
    res.status(201).json(session);
  }),
);

// ----------------------------------------------------
// Refresh Token Rotation (with reuse detection!)
// ----------------------------------------------------
router.post(
  "/refresh",
  authRateLimiter,
  asyncRoute(async (req, res) => {
    if (!verifyCsrfForCookie(req, res)) return;

    const cookies = parseCookies(req);
    const rawRefresh = cookies[REFRESH_COOKIE_NAME] || req.body?.refreshToken;
    if (!rawRefresh) {
      return res.status(401).json({ error: "Refresh token required" });
    }

    const tokenHash = hashToken(rawRefresh);
    const sessionRow = await prisma.session.findUnique({
      where: { tokenHash },
      include: { user: true },
    });

    if (!sessionRow) {
      clearAuthCookies(res);
      return res.status(401).json({ error: "Invalid refresh session. Please sign in again." });
    }

    // Reuse detection: revoked token presented -> revoke ALL sessions for this user immediately
    if (sessionRow.revokedAt) {
      await prisma.$transaction([
        prisma.session.updateMany({
          where: { userId: sessionRow.userId, revokedAt: null },
          data: { revokedAt: new Date() },
        }),
        prisma.user.update({
          where: { id: sessionRow.userId },
          data: { tokenVersion: { increment: 1 } },
        }),
      ]);
      clearAuthCookies(res);
      await audit(sessionRow.userId, "REFRESH_REUSE_DETECTED", "User", sessionRow.userId);
      return res.status(401).json({ error: "Session compromised or reused. Please sign in again." });
    }

    if (sessionRow.expiresAt <= new Date()) {
      clearAuthCookies(res);
      return res.status(401).json({ error: "Session expired. Please sign in again." });
    }

    // Rotate atomically: revoke old refresh token & issue new session pair
    await prisma.session.update({
      where: { id: sessionRow.id },
      data: { revokedAt: new Date(), lastUsedAt: new Date() },
    });

    const newSession = await issueAuthSession(req, res, sessionRow.user);
    res.json(newSession);
  }),
);

// ----------------------------------------------------
// Logout & Logout All Devices
// ----------------------------------------------------
router.post(
  "/logout",
  asyncRoute(async (req, res) => {
    const cookies = parseCookies(req);
    const rawRefresh = cookies[REFRESH_COOKIE_NAME] || req.body?.refreshToken;
    if (rawRefresh) {
      await prisma.session.updateMany({
        where: { tokenHash: hashToken(rawRefresh), revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    clearAuthCookies(res);
    res.json({ success: true, message: "Signed out successfully." });
  }),
);

router.post(
  "/logout-all",
  auth,
  asyncRoute(async (req, res) => {
    await prisma.$transaction([
      prisma.session.updateMany({
        where: { userId: req.user.id, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
      prisma.user.update({
        where: { id: req.user.id },
        data: { tokenVersion: { increment: 1 } },
      }),
    ]);
    clearAuthCookies(res);
    await audit(req.user.id, "LOGOUT_ALL", "User", req.user.id);
    res.json({ success: true, message: "All active sessions have been revoked." });
  }),
);

// ----------------------------------------------------
// Active Sessions Management
// ----------------------------------------------------
router.get(
  "/sessions",
  auth,
  asyncRoute(async (req, res) => {
    const sessions = await prisma.session.findMany({
      where: {
        userId: req.user.id,
        revokedAt: null,
        expiresAt: { gt: new Date() },
      },
      select: {
        id: true,
        userAgent: true,
        ipAddress: true,
        createdAt: true,
        lastUsedAt: true,
        expiresAt: true,
      },
      orderBy: { lastUsedAt: "desc" },
    });
    res.json(sessions);
  }),
);

router.delete(
  "/sessions/:id",
  auth,
  asyncRoute(async (req, res) => {
    const updated = await prisma.session.updateMany({
      where: { id: req.params.id, userId: req.user.id, revokedAt: null },
      data: { revokedAt: new Date() },
    });
    if (updated.count === 0) {
      return res.status(404).json({ error: "Active session not found" });
    }
    res.json({ success: true });
  }),
);

// ----------------------------------------------------
// Email Verification OTP
// ----------------------------------------------------
router.post(
  "/resend-verification",
  auth,
  passwordResetRateLimiter,
  authRateLimiter,
  asyncRoute(async (req, res) => {
    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    if (!user) return res.status(404).json({ error: "User not found" });
    if (user.emailVerified) {
      return res.json({ success: true, message: "Email is already verified." });
    }
    await createAndSendOtp(user, "EMAIL_VERIFY");
    res.json({ success: true, message: "Verification code sent to your email." });
  }),
);

router.post(
  "/verify-email",
  auth,
  authRateLimiter,
  asyncRoute(async (req, res) => {
    const { code } = req.body;
    const valid = await consumeValidOtp(req.user.id, "EMAIL_VERIFY", code);
    if (!valid) {
      return res.status(400).json({ error: "Invalid or expired verification code" });
    }
    await prisma.user.update({
      where: { id: req.user.id },
      data: { emailVerified: true },
    });
    await audit(req.user.id, "EMAIL_VERIFIED", "User", req.user.id);
    res.json({ success: true, emailVerified: true, message: "Email verified successfully." });
  }),
);

// Pre-registration inline email OTP send & verify
router.post(
  "/email-otp/send-register",
  passwordResetRateLimiter,
  authRateLimiter,
  asyncRoute(async (req, res) => {
    const cleanEmail = String(req.body?.email || "").toLowerCase().trim();
    const cleanName = String(req.body?.name || "User").trim();
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    if (!emailPattern.test(cleanEmail)) {
      return res.status(400).json({ error: "No email found" });
    }

    const existing = await prisma.user.findUnique({ where: { email: cleanEmail } });
    if (existing) {
      return res.status(409).json({
        error: "An account with this email address already exists. Please sign in.",
      });
    }

    const domain = cleanEmail.split("@")[1];
    try {
      const mxRecords = await dns.resolveMx(domain);
      if (!mxRecords || mxRecords.length === 0) {
        return res.status(400).json({ error: "No email found" });
      }
    } catch {
      return res.status(400).json({ error: "No email found" });
    }

    const code = generateOtp();
    const sent = await communicationService.sendAuthCodeEmail({
      to: cleanEmail,
      name: cleanName,
      purpose: "EMAIL_VERIFY",
      code,
    });
    if (!sent?.success) {
      return res.status(400).json({ error: "No email found" });
    }

    const challengeToken = jwt.sign(
      { typ: "email_register_otp", email: cleanEmail, otpHash: hashToken(code) },
      config.jwtSecret,
      { expiresIn: "10m" },
    );

    res.json({
      success: true,
      challengeToken,
      message: "6-digit OTP sent to your email.",
    });
  }),
);

router.post(
  "/email-otp/verify-register",
  authRateLimiter,
  asyncRoute(async (req, res) => {
    const cleanEmail = String(req.body?.email || "").toLowerCase().trim();
    const cleanCode = String(req.body?.code || "").trim();
    const { challengeToken } = req.body || {};

    if (!challengeToken || !/^\d{6}$/.test(cleanCode)) {
      return res.status(400).json({ error: "Invalid OTP" });
    }

    let payload;
    try {
      payload = jwt.verify(challengeToken, config.jwtSecret);
    } catch {
      return res.status(400).json({ error: "Invalid OTP" });
    }

    if (
      payload?.typ !== "email_register_otp" ||
      payload?.email !== cleanEmail ||
      payload?.otpHash !== hashToken(cleanCode)
    ) {
      return res.status(400).json({ error: "Invalid OTP" });
    }

    const emailToken = jwt.sign(
      { typ: "email_verified", email: cleanEmail },
      config.jwtSecret,
      { expiresIn: "20m" },
    );

    res.json({
      success: true,
      emailToken,
      message: "Email verified successfully.",
    });
  }),
);

// Public Email Verification during Sign In / Sign Up (issues session on success)
router.post(
  "/email-otp/verify",
  authRateLimiter,
  asyncRoute(async (req, res) => {
    const cleanEmail = String(req.body?.email || "").toLowerCase().trim();
    const { code } = req.body || {};
    if (!cleanEmail || !code) {
      return res.status(400).json({ error: "Invalid OTP" });
    }
    const user = await prisma.user.findUnique({ where: { email: cleanEmail } });
    if (!user) {
      return res.status(400).json({ error: "No email found" });
    }
    const valid = await consumeValidOtp(user.id, "EMAIL_VERIFY", code);
    if (!valid) {
      return res.status(400).json({ error: "Invalid OTP" });
    }
    const updatedUser = await prisma.user.update({
      where: { id: user.id },
      data: { emailVerified: true },
    });
    await audit(user.id, "EMAIL_VERIFIED", "User", user.id);
    const session = await issueAuthSession(req, res, updatedUser);
    res.json(session);
  }),
);

router.post(
  "/email-otp/resend",
  passwordResetRateLimiter,
  authRateLimiter,
  asyncRoute(async (req, res) => {
    const cleanEmail = String(req.body?.email || "").toLowerCase().trim();
    if (!cleanEmail) {
      return res.status(400).json({ error: "Email address is required." });
    }
    const user = await prisma.user.findUnique({ where: { email: cleanEmail } });
    if (user && !user.emailVerified) {
      await createAndSendOtp(user, "EMAIL_VERIFY").catch((err) =>
        console.warn("Email verification OTP resend failed:", err?.message || err),
      );
    }
    res.json({
      success: true,
      message: "If this email needs verification, a 6-digit code has been sent.",
    });
  }),
);

// ----------------------------------------------------
// Forgot & Reset Password (non-enumerating + revokes all sessions)
// ----------------------------------------------------
router.post(
  "/forgot-password",
  passwordResetRateLimiter,
  asyncRoute(async (req, res) => {
    const { email } = req.body;
    if (!email) {
      return res.status(400).json({ error: "Email address is required" });
    }

    const user = await prisma.user.findUnique({
      where: { email: String(email).toLowerCase().trim() },
    });
    if (user) {
      createAndSendOtp(user, "PASSWORD_RESET").catch((err) =>
        console.warn("Password reset OTP dispatch failed:", err?.message || err),
      );
      await audit(user.id, "PASSWORD_RESET_REQUESTED", "User", user.id);
    }

    // Always return identical response to prevent account enumeration
    res.json({
      success: true,
      message: "If an account exists for that email, a 6-digit password reset code has been sent.",
    });
  }),
);

router.post(
  "/reset-password",
  passwordResetRateLimiter,
  asyncRoute(async (req, res) => {
    const { email, code, newPassword } = req.body;
    if (!email || !code || !newPassword) {
      return res.status(400).json({ error: "Email, reset code, and new password are required" });
    }

    const pwError = validatePasswordStrength(newPassword);
    if (pwError) {
      return res.status(400).json({ error: pwError });
    }

    const user = await prisma.user.findUnique({
      where: { email: String(email).toLowerCase().trim() },
    });
    if (!user) {
      return res.status(400).json({ error: "Invalid or expired reset code" });
    }

    const valid = await consumeValidOtp(user.id, "PASSWORD_RESET", code);
    if (!valid) {
      return res.status(400).json({ error: "Invalid or expired reset code" });
    }

    const passwordHash = await bcrypt.hash(String(newPassword), 12);
    await prisma.$transaction([
      prisma.user.update({
        where: { id: user.id },
        data: {
          passwordHash,
          failedLoginAttempts: 0,
          lockedUntil: null,
          tokenVersion: { increment: 1 },
        },
      }),
      prisma.session.updateMany({
        where: { userId: user.id, revokedAt: null },
        data: { revokedAt: new Date() },
      }),
    ]);

    clearAuthCookies(res);
    await audit(user.id, "PASSWORD_RESET_COMPLETED", "User", user.id);
    res.json({ success: true, message: "Password updated. Please sign in with your new password." });
  }),
);

// ----------------------------------------------------
// TOTP Multi-Factor Authentication (MFA / 2FA)
// ----------------------------------------------------
router.post(
  "/mfa/setup",
  auth,
  asyncRoute(async (req, res) => {
    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    if (!user) return res.status(404).json({ error: "User not found" });

    const secret = generateTotpSecret();
    await prisma.user.update({
      where: { id: user.id },
      data: { mfaSecret: encryptSecret(secret), mfaEnabled: false },
    });

    res.json({
      secret,
      otpauthUri: buildOtpAuthUri({ secret, email: user.email }),
      message: "Scan this URI or enter the secret in your authenticator app, then confirm with a 6-digit code.",
    });
  }),
);

router.post(
  "/mfa/enable",
  auth,
  authRateLimiter,
  asyncRoute(async (req, res) => {
    const { totpCode } = req.body;
    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    if (!user || !user.mfaSecret) {
      return res.status(400).json({ error: "Run MFA setup first before enabling." });
    }
    const secret = decryptSecret(user.mfaSecret);
    if (!secret || !verifyTotp(secret, totpCode)) {
      return res.status(400).json({ error: "Invalid 6-digit authenticator code" });
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { mfaEnabled: true },
    });
    await audit(user.id, "MFA_ENABLED", "User", user.id);
    res.json({ success: true, mfaEnabled: true, message: "Two-factor authentication enabled." });
  }),
);

router.post(
  "/mfa/disable",
  auth,
  authRateLimiter,
  asyncRoute(async (req, res) => {
    const { currentPassword, totpCode } = req.body;
    if (!currentPassword || !totpCode) {
      return res.status(400).json({ error: "Current password and 6-digit authenticator code are required" });
    }
    const user = await prisma.user.findUnique({ where: { id: req.user.id } });
    if (!user || !user.mfaEnabled || !user.mfaSecret) {
      return res.status(400).json({ error: "MFA is not currently enabled." });
    }
    const pwOk = await bcrypt.compare(String(currentPassword), user.passwordHash);
    if (!pwOk) {
      return res.status(400).json({ error: "Current password does not match" });
    }
    const secret = decryptSecret(user.mfaSecret);
    if (!secret || !verifyTotp(secret, totpCode)) {
      return res.status(400).json({ error: "Invalid 6-digit authenticator code" });
    }

    await prisma.user.update({
      where: { id: user.id },
      data: { mfaEnabled: false, mfaSecret: null },
    });
    await audit(user.id, "MFA_DISABLED", "User", user.id);
    res.json({ success: true, mfaEnabled: false, message: "Two-factor authentication disabled." });
  }),
);

// ----------------------------------------------------
// User Profile & Settings (/api/auth/me)
// ----------------------------------------------------
router.get(
  "/me",
  auth,
  asyncRoute(async (req, res) => {
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      include: { patient: true },
    });
    if (!user) return res.status(404).json({ error: "User profile not found" });

    res.json({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      emailVerified: Boolean(user.emailVerified),
      mfaEnabled: Boolean(user.mfaEnabled),
      phone: user.patient?.phone || null,
      address: user.patient?.address || null,
      patientCode: user.patient?.patientCode || null,
      gender: user.patient?.gender || null,
      dateOfBirth: user.patient?.dateOfBirth || null,
    });
  }),
);

router.patch(
  "/me",
  auth,
  asyncRoute(async (req, res) => {
    const { name, email, phone, address, gender, dateOfBirth, currentPassword, newPassword } =
      req.body;
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      include: { patient: true },
    });
    if (!user) return res.status(404).json({ error: "User not found" });

    const nextEmail = email ? String(email).toLowerCase().trim() : user.email;
    const emailChanged = nextEmail !== user.email;
    if (emailChanged) {
      const existing = await prisma.user.findUnique({ where: { email: nextEmail } });
      if (existing && existing.id !== user.id) {
        return res.status(409).json({ error: "Email is already taken by another account" });
      }
    }

    const nextPhone = phone ? String(phone).trim() : user.patient?.phone;
    if (nextPhone && user.patient && nextPhone !== user.patient.phone) {
      const existingPhone = await prisma.patient.findFirst({ where: { phone: nextPhone } });
      if (existingPhone && existingPhone.id !== user.patient.id) {
        return res
          .status(409)
          .json({ error: "Phone number is already associated with another profile" });
      }
    }

    let passwordHash = user.passwordHash;
    let passwordChanged = false;
    if (newPassword && String(newPassword).trim()) {
      const pwError = validatePasswordStrength(newPassword);
      if (pwError) {
        return res.status(400).json({ error: pwError });
      }
      if (!currentPassword) {
        return res.status(400).json({
          error: "Current password is required to set a new password",
        });
      }
      const ok = await bcrypt.compare(String(currentPassword), user.passwordHash);
      if (!ok) return res.status(400).json({ error: "Current password does not match" });
      passwordHash = await bcrypt.hash(String(newPassword), 12);
      passwordChanged = true;
    }

    const updated = await prisma.$transaction(async (tx) => {
      const u = await tx.user.update({
        where: { id: user.id },
        data: {
          name: name ? String(name).trim() : user.name,
          email: nextEmail,
          passwordHash,
          ...(emailChanged ? { emailVerified: false } : {}),
          ...(passwordChanged ? { tokenVersion: { increment: 1 } } : {}),
        },
      });

      if (passwordChanged) {
        await tx.session.updateMany({
          where: { userId: user.id, revokedAt: null },
          data: { revokedAt: new Date() },
        });
      }

      let updatedPatient = null;
      if (user.patient) {
        const patientData = {
          fullName: name ? String(name).trim() : user.patient.fullName,
          email: nextEmail,
        };
        if (phone) patientData.phone = String(phone).trim();
        if (address !== undefined) patientData.address = address ? String(address).trim() : null;
        if (gender !== undefined) patientData.gender = gender;
        if (dateOfBirth) {
          const parsed = new Date(dateOfBirth);
          if (!Number.isNaN(parsed.getTime())) {
            patientData.dateOfBirth = parsed;
          }
        }

        updatedPatient = await tx.patient.update({
          where: { id: user.patient.id },
          data: patientData,
        });
      }

      return { user: u, patient: updatedPatient || user.patient };
    });

    if (emailChanged) {
      createAndSendOtp(updated.user, "EMAIL_VERIFY").catch((err) =>
        console.warn("Email verification OTP dispatch failed:", err?.message || err),
      );
    }

    await audit(user.id, "PROFILE_UPDATE", "User", user.id);
    const session = await issueAuthSession(req, res, updated.user);

    res.json({
      ...session,
      profile: {
        id: updated.user.id,
        name: updated.user.name,
        email: updated.user.email,
        role: updated.user.role,
        emailVerified: Boolean(updated.user.emailVerified),
        mfaEnabled: Boolean(updated.user.mfaEnabled),
        phone: updated.patient?.phone || null,
        address: updated.patient?.address || null,
        patientCode: updated.patient?.patientCode || null,
        gender: updated.patient?.gender || null,
        dateOfBirth: updated.patient?.dateOfBirth || null,
      },
    });
  }),
);


// ----------------------------------------------------
// Phone OTP — Send (pre-registration verification)
// POST /auth/phone-otp/send  { phone: "9876543210" }
// ----------------------------------------------------
router.post(
  "/phone-otp/send",
  authRateLimiter,
  asyncRoute(async (req, res) => {
    const phone = String(req.body?.phone || "").trim();
    if (!PHONE_REGEX.test(phone)) {
      return res.status(400).json({ error: "Enter a valid 10-digit Indian mobile number." });
    }

    // Invalidate existing unused OTPs for this phone
    await prisma.phoneOtp.updateMany({
      where: { phone, verifiedAt: null, expiresAt: { gt: new Date() } },
      data: { expiresAt: new Date() }, // expire them immediately
    });

    const code = generateOtp(); // 6-digit
    const codeHash = hashToken(code);
    const expiresAt = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

    await prisma.phoneOtp.create({ data: { phone, codeHash, expiresAt } });

    // --- Send OTP via Twilio Verify Service ---
    const twilioSid     = process.env.TWILIO_ACCOUNT_SID;
    const twilioToken   = process.env.TWILIO_AUTH_TOKEN;
    const twilioVerifySid = process.env.TWILIO_VERIFY_SID; // e.g. VAxxxxxxxxxxxxxxxx

    if (twilioSid && twilioToken && twilioVerifySid) {
      try {
        const credentials = Buffer.from(`${twilioSid}:${twilioToken}`).toString("base64");
        const verifyRes = await fetch(
          `https://verify.twilio.com/v2/Services/${twilioVerifySid}/Verifications`,
          {
            method: "POST",
            headers: {
              "Authorization": `Basic ${credentials}`,
              "Content-Type": "application/x-www-form-urlencoded",
            },
            body: new URLSearchParams({
              To: `+91${phone}`,
              Channel: "sms",
            }).toString(),
          }
        );
        const verifyJson = await verifyRes.json();
        console.log("Twilio Verify response:", JSON.stringify({ status: verifyJson?.status, sid: verifyJson?.sid }));
        if (verifyJson?.status === "pending") {
          console.log(`📱 OTP dispatched via Twilio Verify to +91${phone.slice(0,3)}****${phone.slice(7)}`);
        } else {
          console.warn("Twilio Verify issue:", verifyJson?.message || JSON.stringify(verifyJson));
        }
      } catch (smsErr) {
        console.error("Twilio Verify error:", smsErr?.message);
      }
    } else {
      // No SMS provider — log OTP to console for local dev
      console.log(`📱 [PHONE OTP] +91${phone} → Code: ${code} (expires in 10 min)`);
    }

    res.json({ success: true, message: `OTP sent to +91${phone.slice(0,3)}****${phone.slice(7)}` });
  }),
);

// ----------------------------------------------------
// Phone OTP — Verify
// POST /auth/phone-otp/verify  { phone, code }
// Returns { verified: true, token: "<short-lived JWT>" }
// ----------------------------------------------------
router.post(
  "/phone-otp/verify",
  authRateLimiter,
  asyncRoute(async (req, res) => {
    const phone = String(req.body?.phone || "").trim();
    const code  = String(req.body?.code  || "").trim();

    if (!PHONE_REGEX.test(phone)) {
      return res.status(400).json({ error: "Invalid phone number." });
    }
    if (!/^\d{6}$/.test(code)) {
      return res.status(400).json({ error: "OTP must be exactly 6 digits." });
    }

    // Try Twilio Verify first, then fall back to local DB OTP
    const twilioSid2     = process.env.TWILIO_ACCOUNT_SID;
    const twilioToken2   = process.env.TWILIO_AUTH_TOKEN;
    const twilioVerifySid2 = process.env.TWILIO_VERIFY_SID;

    let otpVerified = false;

    if (twilioSid2 && twilioToken2 && twilioVerifySid2) {
      try {
        const credentials2 = Buffer.from(`${twilioSid2}:${twilioToken2}`).toString("base64");
        const checkRes = await fetch(
          `https://verify.twilio.com/v2/Services/${twilioVerifySid2}/VerificationCheck`,
          {
            method: "POST",
            headers: {
              "Authorization": `Basic ${credentials2}`,
              "Content-Type": "application/x-www-form-urlencoded",
            },
            body: new URLSearchParams({
              To: `+91${phone}`,
              Code: code,
            }).toString(),
          }
        );
        const checkJson = await checkRes.json();
        console.log("Twilio Verify check:", JSON.stringify({ status: checkJson?.status }));
        if (checkJson?.status === "approved") {
          otpVerified = true;
        } else {
          return res.status(400).json({ error: "Incorrect or expired OTP. Please request a new one." });
        }
      } catch (e) {
        console.error("Twilio Verify check error:", e?.message);
        // Fall through to local DB check
      }
    }

    if (!otpVerified) {
      // Fall back to local DB OTP (dev mode)
      const record = await prisma.phoneOtp.findFirst({
        where: {
          phone,
          codeHash: hashToken(code),
          verifiedAt: null,
          expiresAt: { gt: new Date() },
        },
        orderBy: { createdAt: "desc" },
      });

      if (!record) {
        return res.status(400).json({ error: "Incorrect or expired OTP. Please request a new one." });
      }

      await prisma.phoneOtp.update({
        where: { id: record.id },
        data: { verifiedAt: new Date() },
      });
    }

    // Issue a short-lived phone-verified token so the registration form can prove verification
    const import_jwt = (await import("jsonwebtoken")).default;
    const phoneToken = import_jwt.sign(
      { typ: "phone_verified", phone },
      config.jwtSecret,
      { expiresIn: "15m" },
    );

    res.json({ verified: true, phoneToken });
  }),
);

export default router;
