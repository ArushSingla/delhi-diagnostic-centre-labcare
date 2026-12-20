import { Router } from "express";
import bcrypt from "bcryptjs";
import prisma from "../config/db.js";
import { auth, signIn } from "../middleware/auth.js";
import { authRateLimiter } from "../middleware/security.js";
import { asyncRoute } from "../middleware/errorHandler.js";
import { audit } from "../services/auditService.js";
import { makeCode } from "../utils/sanitize.js";

const router = Router();

// ----------------------------------------------------
// Authentication: Login & Register
// ----------------------------------------------------
router.post(
  "/login",
  authRateLimiter,
  asyncRoute(async (req, res) => {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ error: "Email address and password are required" });
    }

    const user = await prisma.user.findUnique({
      where: { email: String(email).toLowerCase().trim() },
    });
    if (!user) {
      return res.status(401).json({ error: "Invalid email address or password" });
    }

    const matches = await bcrypt.compare(String(password), user.passwordHash);
    if (!matches) {
      return res.status(401).json({ error: "Invalid email address or password" });
    }

    await audit(user.id, "LOGIN", "User", user.id);
    res.json(signIn(user));
  }),
);

router.post(
  "/register",
  authRateLimiter,
  asyncRoute(async (req, res) => {
    const { email, password, name, phone, gender, address } = req.body;
    if (!email || !password || !name || !phone) {
      return res.status(400).json({
        error: "Full name, mobile phone number, email and password are required",
      });
    }
    if (String(password).length < 8) {
      return res.status(400).json({
        error: "Password must be at least 8 characters in length",
      });
    }

    const cleanEmail = String(email).toLowerCase().trim();
    const cleanPhone = String(phone).trim();

    const existing = await prisma.user.findUnique({ where: { email: cleanEmail } });
    if (existing) {
      return res.status(409).json({
        error: "An account with this email address already exists. Please sign in.",
      });
    }

    // Security: do NOT hijack or auto-link existing Patient records based on unverified phone number
    const existingPatient = await prisma.patient.findFirst({
      where: { phone: cleanPhone },
      select: { id: true, userId: true },
    });
    if (existingPatient) {
      return res.status(409).json({
        error: existingPatient.userId
          ? "An account is already registered with this phone number. Please sign in."
          : "A clinic record with this phone number already exists. Please contact the lab desk to verify your identity and link your account.",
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
    res.status(201).json(signIn(user));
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

    // Validate email uniqueness if changing
    const nextEmail = email ? String(email).toLowerCase().trim() : user.email;
    if (nextEmail !== user.email) {
      const existing = await prisma.user.findUnique({ where: { email: nextEmail } });
      if (existing && existing.id !== user.id) {
        return res.status(409).json({ error: "Email is already taken by another account" });
      }
    }

    // Phone uniqueness if user is patient and changing phone
    const nextPhone = phone ? String(phone).trim() : user.patient?.phone;
    if (nextPhone && user.patient && nextPhone !== user.patient.phone) {
      const existingPhone = await prisma.patient.findFirst({ where: { phone: nextPhone } });
      if (existingPhone && existingPhone.id !== user.patient.id) {
        return res
          .status(409)
          .json({ error: "Phone number is already associated with another profile" });
      }
    }

    // Strict password change validation: ALWAYS require currentPassword
    let passwordHash = user.passwordHash;
    if (newPassword && String(newPassword).trim()) {
      if (String(newPassword).length < 8) {
        return res.status(400).json({ error: "New password must be at least 8 characters" });
      }
      if (!currentPassword) {
        return res.status(400).json({
          error: "Current password is required to set a new password",
        });
      }
      const ok = await bcrypt.compare(String(currentPassword), user.passwordHash);
      if (!ok) return res.status(400).json({ error: "Current password does not match" });
      passwordHash = await bcrypt.hash(String(newPassword), 12);
    }

    // Perform atomic update
    const updated = await prisma.$transaction(async (tx) => {
      const u = await tx.user.update({
        where: { id: user.id },
        data: {
          name: name ? String(name).trim() : user.name,
          email: nextEmail,
          passwordHash,
        },
      });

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

    await audit(user.id, "PROFILE_UPDATE", "User", user.id);
    const session = signIn(updated.user);
    res.json({
      ...session,
      profile: {
        id: updated.user.id,
        name: updated.user.name,
        email: updated.user.email,
        role: updated.user.role,
        phone: updated.patient?.phone || null,
        address: updated.patient?.address || null,
        patientCode: updated.patient?.patientCode || null,
        gender: updated.patient?.gender || null,
        dateOfBirth: updated.patient?.dateOfBirth || null,
      },
    });
  }),
);

export default router;
