import { Router } from "express";
import prisma from "../config/db.js";
import { auth, staffOnly } from "../middleware/auth.js";
import { asyncRoute } from "../middleware/errorHandler.js";
import { audit } from "../services/auditService.js";
import { makeCode } from "../utils/sanitize.js";

const router = Router();

// ----------------------------------------------------
// Staff Patient Management (/api/patients)
// ----------------------------------------------------
router.get(
  "/patients",
  auth,
  staffOnly,
  asyncRoute(async (req, res) => {
    const q = req.query.q ? String(req.query.q).trim() : "";
    const where = q
      ? {
          OR: [
            { fullName: { contains: q, mode: "insensitive" } },
            { phone: { contains: q } },
            { patientCode: { contains: q, mode: "insensitive" } },
            { email: { contains: q, mode: "insensitive" } },
          ],
        }
      : {};

    const patients = await prisma.patient.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take: 100,
    });
    res.json(patients);
  }),
);

router.post(
  "/patients",
  auth,
  staffOnly,
  asyncRoute(async (req, res) => {
    const { fullName, phone, email, gender, address, dateOfBirth } = req.body;
    if (!fullName?.trim() || !phone?.trim()) {
      return res.status(400).json({ error: "Patient full name and phone number are required" });
    }

    const cleanPhone = String(phone).trim();
    const existing = await prisma.patient.findFirst({ where: { phone: cleanPhone } });
    if (existing) {
      return res.status(409).json({
        error: `A patient with phone ${cleanPhone} already exists (${existing.fullName})`,
      });
    }

    const patient = await prisma.patient.create({
      data: {
        patientCode: makeCode("PAT"),
        fullName: String(fullName).trim(),
        phone: cleanPhone,
        email: email ? String(email).toLowerCase().trim() : null,
        gender: gender || "Other",
        address: address ? String(address).trim() : null,
        dateOfBirth: dateOfBirth ? new Date(dateOfBirth) : null,
      },
    });

    await audit(req.user.id, "CREATE", "Patient", patient.id);
    res.status(201).json(patient);
  }),
);

router.patch(
  "/patients/:id",
  auth,
  staffOnly,
  asyncRoute(async (req, res) => {
    const { fullName, phone, email, gender, address, dateOfBirth } = req.body;
    const existing = await prisma.patient.findUnique({ where: { id: req.params.id } });
    if (!existing) return res.status(404).json({ error: "Patient record not found" });

    const updateData = {};
    if (fullName) updateData.fullName = String(fullName).trim();
    if (phone) updateData.phone = String(phone).trim();
    if (email !== undefined) updateData.email = email ? String(email).toLowerCase().trim() : null;
    if (gender) updateData.gender = gender;
    if (address !== undefined) updateData.address = address ? String(address).trim() : null;
    if (dateOfBirth) updateData.dateOfBirth = new Date(dateOfBirth);

    const updated = await prisma.patient.update({
      where: { id: req.params.id },
      data: updateData,
    });

    await audit(req.user.id, "UPDATE", "Patient", updated.id);
    res.json(updated);
  }),
);

// ----------------------------------------------------
// Lab Members List (/api/members & legacy alias /api/technicians)
// ----------------------------------------------------
const listLabMembers = asyncRoute(async (_req, res) => {
  const members = await prisma.user.findMany({
    where: { role: { in: ["LAB_TECHNICIAN", "ADMIN"] } },
    select: { id: true, name: true, email: true, role: true },
    orderBy: { name: "asc" },
  });
  res.json(members);
});

router.get("/members", auth, staffOnly, listLabMembers);
router.get("/technicians", auth, staffOnly, listLabMembers);

export default router;
