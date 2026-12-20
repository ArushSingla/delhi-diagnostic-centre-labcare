import { Router } from "express";
import prisma from "../config/db.js";
import { auth, staffOnly, adminOnly } from "../middleware/auth.js";
import { asyncRoute } from "../middleware/errorHandler.js";
import { audit } from "../services/auditService.js";

const router = Router();

router.use(auth, staffOnly);

router.get(
  "/",
  asyncRoute(async (req, res) => {
    const showAll = req.query.all === "true" || req.user.role === "ADMIN" || req.user.role === "LAB_TECHNICIAN";
    const where = showAll ? {} : { active: true };
    const tests = await prisma.test.findMany({
      where,
      orderBy: { name: "asc" },
    });
    res.json(tests.map((t) => ({ ...t, price: t.pricePaise / 100 })));
  }),
);

router.post(
  "/",
  adminOnly,
  asyncRoute(async (req, res) => {
    const { code, name, category, price, sampleType, preparation, turnaroundHours, active } = req.body;
    if (!code || !name || price === undefined) {
      return res.status(400).json({ error: "Test code, name, and price are required" });
    }

    const test = await prisma.test.create({
      data: {
        code: code.trim().toUpperCase(),
        name: name.trim(),
        category: category || "General Pathology",
        pricePaise: Math.round(Number(price) * 100),
        sampleType: sampleType || "Blood",
        preparation: preparation || null,
        turnaroundHours: turnaroundHours ? Number(turnaroundHours) : 12,
        active: active !== undefined ? Boolean(active) : true,
      },
    });

    await audit(req.user.id, "CREATE", "Test", test.id);
    res.status(201).json({ ...test, price: test.pricePaise / 100 });
  }),
);

router.patch(
  "/:id",
  adminOnly,
  asyncRoute(async (req, res) => {
    const { name, category, price, sampleType, preparation, turnaroundHours, active } = req.body;
    const existing = await prisma.test.findUnique({ where: { id: req.params.id } });
    if (!existing) return res.status(404).json({ error: "Test investigation not found" });

    const updateData = {};
    if (name !== undefined) updateData.name = name.trim();
    if (category !== undefined) updateData.category = category;
    if (price !== undefined) updateData.pricePaise = Math.round(Number(price) * 100);
    if (sampleType !== undefined) updateData.sampleType = sampleType;
    if (preparation !== undefined) updateData.preparation = preparation;
    if (turnaroundHours !== undefined) updateData.turnaroundHours = Number(turnaroundHours);
    if (active !== undefined) updateData.active = Boolean(active);

    const updated = await prisma.test.update({
      where: { id: req.params.id },
      data: updateData,
    });

    await audit(req.user.id, "UPDATE", "Test", updated.id);
    res.json({ ...updated, price: updated.pricePaise / 100 });
  }),
);

export default router;
