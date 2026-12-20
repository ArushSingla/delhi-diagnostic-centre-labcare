import { Router } from "express";
import bcrypt from "bcryptjs";
import prisma from "../config/db.js";
import { auth, signIn } from "../middleware/auth.js";
import { authRateLimiter } from "../middleware/security.js";
import { asyncRoute } from "../middleware/errorHandler.js";
import { audit } from "../services/auditService.js";

const router = Router();

function makeCode(prefix) {
  return `${prefix}-${new Date().getFullYear()}-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
}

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
      where: { email: email.toLowerCase().trim() },
    });
    if (!user) {
      return res.status(401).json({ error: "Invalid email address or password" });
    }

    const matches = await bcrypt.compare(password, user.passwordHash);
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
      return res.status(400).json({ error: "Full name, mobile phone number, email and password are required" });
    }
    if (password.length < 6) {
      return res.status(400).json({ error: "Password must be at least 6 characters in length" });
    }

    const cleanEmail = email.toLowerCase().trim();
    const existing = await prisma.user.findUnique({ where: { email: cleanEmail } });
    if (existing) {
      return res.status(409).json({ error: "An account with this email address already exists. Please sign in." });
    }

    const passwordHash = await bcrypt.hash(password, 12);

    const user = await prisma.$transaction(async (tx) => {
      const u = await tx.user.create({
        data: {
          email: cleanEmail,
          passwordHash,
          name: name.trim(),
          role: "PATIENT",
        },
      });

      let patient = await tx.patient.findFirst({ where: { phone: phone.trim() } });
      if (patient) {
        if (patient.userId) {
          throw new Error("This patient record is already linked to an account");
        }
        await tx.patient.update({
          where: { id: patient.id },
          data: {
            userId: u.id,
            email: cleanEmail,
            address: address ? address.trim() : patient.address,
            gender: gender || patient.gender,
          },
        });
      } else {
        await tx.patient.create({
          data: {
            patientCode: makeCode("PAT"),
            fullName: name.trim(),
            phone: phone.trim(),
            email: cleanEmail,
            gender: gender || "Other",
            address: address ? address.trim() : null,
            userId: u.id,
          },
        });
      }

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
    const { name, email, phone, address, gender, dateOfBirth, currentPassword, newPassword } = req.body;
    const user = await prisma.user.findUnique({
      where: { id: req.user.id },
      include: { patient: true },
    });
    if (!user) return res.status(404).json({ error: "User not found" });

    // Validate email uniqueness if changing
    const nextEmail = email ? email.toLowerCase().trim() : user.email;
    if (nextEmail !== user.email) {
      const existing = await prisma.user.findUnique({ where: { email: nextEmail } });
      if (existing && existing.id !== user.id) {
        return res.status(409).json({ error: "Email is already taken by another account" });
      }
    }

    // Phone uniqueness if user is patient and changing phone
    const nextPhone = phone ? phone.trim() : user.patient?.phone;
    if (nextPhone && user.patient && nextPhone !== user.patient.phone) {
      const existingPhone = await prisma.patient.findFirst({ where: { phone: nextPhone } });
      if (existingPhone && existingPhone.id !== user.patient.id) {
        return res.status(409).json({ error: "Phone number is already associated with another profile" });
      }
    }

    // Password change validation if newPassword provided
    let passwordHash = user.passwordHash;
    if (newPassword && newPassword.trim()) {
      if (newPassword.length < 6) {
        return res.status(400).json({ error: "New password must be at least 6 characters" });
      }
      if (currentPassword) {
        const ok = await bcrypt.compare(currentPassword, user.passwordHash);
        if (!ok) return res.status(400).json({ error: "Current password does not match" });
      }
      passwordHash = await bcrypt.hash(newPassword, 12);
    }

    // Perform atomic update
    const updated = await prisma.$transaction(async (tx) => {
      const u = await tx.user.update({
        where: { id: user.id },
        data: {
          name: name ? name.trim() : user.name,
          email: nextEmail,
          passwordHash,
        },
      });

      let updatedPatient = null;
      if (user.patient) {
        const patientData = {
          fullName: name ? name.trim() : user.patient.fullName,
          email: nextEmail,
        };
        if (phone) patientData.phone = phone.trim();
        if (address !== undefined) patientData.address = address ? address.trim() : null;
        if (gender !== undefined) patientData.gender = gender;
        if (dateOfBirth) patientData.dateOfBirth = new Date(dateOfBirth);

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
