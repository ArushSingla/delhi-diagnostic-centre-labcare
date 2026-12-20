import { Router } from "express";
import prisma from "../config/db.js";
import { auth, staffOnly, adminOnly } from "../middleware/auth.js";
import { asyncRoute } from "../middleware/errorHandler.js";
import { audit } from "../services/auditService.js";

const router = Router();

router.use(auth, staffOnly);

router.get(
  "/",
  asyncRoute(async (_req, res) => {
    const rows = await prisma.testPackage.findMany({ orderBy: { pricePaise: "asc" } });
    res.json(
      rows.map((p) => {
        let meta = {};
        try {
          if (p.description && p.description.startsWith("{")) {
            meta = JSON.parse(p.description);
          }
        } catch {}
        return {
          ...p,
          price: p.pricePaise / 100,
          tagline: meta.tagline || p.description || "",
          badge: meta.badge || "RECOMMENDED",
          turnaroundHours: meta.turnaroundHours || 12,
          sampleType: meta.sampleType || "Blood & Urine",
          fasting: meta.fasting || "",
          testsIncluded: meta.testsIncluded || [],
          originalPrice: meta.originalPrice || Math.round((p.pricePaise / 100) * 2),
          savingPercent: meta.savingPercent || 50,
        };
      }),
    );
  }),
);

router.post(
  "/",
  adminOnly,
  asyncRoute(async (req, res) => {
    const {
      name,
      description,
      price,
      tagline,
      badge,
      turnaroundHours,
      sampleType,
      fasting,
      testsIncluded,
      originalPrice,
      savingPercent,
    } = req.body;

    if (!name?.trim() || price === undefined) {
      return res.status(400).json({ error: "Package name and offer price are required" });
    }

    let finalDesc = description || null;
    if (!finalDesc && (tagline || badge || testsIncluded)) {
      finalDesc = JSON.stringify({
        tagline: tagline || "",
        badge: badge || "RECOMMENDED",
        turnaroundHours: turnaroundHours ? Number(turnaroundHours) : 12,
        sampleType: sampleType || "Blood & Urine",
        fasting: fasting || "",
        testsIncluded: Array.isArray(testsIncluded)
          ? testsIncluded
          : typeof testsIncluded === "string"
            ? testsIncluded.split("\n").map((s) => s.trim()).filter(Boolean)
            : [],
        originalPrice: originalPrice ? Number(originalPrice) : Math.round(Number(price) * 2),
        savingPercent: savingPercent ? Number(savingPercent) : 50,
      });
    }

    const pkg = await prisma.testPackage.create({
      data: {
        name: name.trim(),
        description: finalDesc,
        pricePaise: Math.round(Number(price) * 100),
        active: true,
      },
    });

    await audit(req.user.id, "CREATE", "TestPackage", pkg.id);
    res.status(201).json({ ...pkg, price: pkg.pricePaise / 100 });
  }),
);

router.patch(
  "/:id",
  adminOnly,
  asyncRoute(async (req, res) => {
    const existing = await prisma.testPackage.findUnique({ where: { id: req.params.id } });
    if (!existing) return res.status(404).json({ error: "Health package not found" });

    const updateData = {};
    if (req.body.name !== undefined) updateData.name = req.body.name.trim();
    if (req.body.active !== undefined) updateData.active = Boolean(req.body.active);
    if (req.body.price !== undefined) {
      updateData.pricePaise = Math.round(Number(req.body.price) * 100);
    }

    if (req.body.description !== undefined) {
      updateData.description = req.body.description;
    } else if (
      req.body.tagline !== undefined ||
      req.body.badge !== undefined ||
      req.body.testsIncluded !== undefined ||
      req.body.turnaroundHours !== undefined ||
      req.body.sampleType !== undefined ||
      req.body.fasting !== undefined ||
      req.body.originalPrice !== undefined ||
      req.body.savingPercent !== undefined
    ) {
      let currentMeta = {};
      try {
        if (existing.description && existing.description.startsWith("{")) {
          currentMeta = JSON.parse(existing.description);
        }
      } catch {}

      const updatedMeta = {
        ...currentMeta,
        ...(req.body.tagline !== undefined && { tagline: req.body.tagline }),
        ...(req.body.badge !== undefined && { badge: req.body.badge }),
        ...(req.body.testsIncluded !== undefined && { testsIncluded: req.body.testsIncluded }),
        ...(req.body.turnaroundHours !== undefined && { turnaroundHours: Number(req.body.turnaroundHours) }),
        ...(req.body.sampleType !== undefined && { sampleType: req.body.sampleType }),
        ...(req.body.fasting !== undefined && { fasting: req.body.fasting }),
        ...(req.body.originalPrice !== undefined && { originalPrice: Number(req.body.originalPrice) }),
        ...(req.body.savingPercent !== undefined && { savingPercent: Number(req.body.savingPercent) }),
      };

      updateData.description = JSON.stringify(updatedMeta);
    }

    const updated = await prisma.testPackage.update({
      where: { id: req.params.id },
      data: updateData,
    });

    await audit(req.user.id, "UPDATE", "TestPackage", updated.id);
    res.json({ ...updated, price: updated.pricePaise / 100 });
  }),
);

router.delete(
  "/:id",
  adminOnly,
  asyncRoute(async (req, res) => {
    await prisma.testPackage.delete({ where: { id: req.params.id } });
    await audit(req.user.id, "DELETE", "TestPackage", req.params.id);
    res.json({ success: true, message: "Package deleted successfully" });
  }),
);

export default router;
