import { Router } from "express";
import prisma from "../config/db.js";
import { auth } from "../middleware/auth.js";
import { asyncRoute } from "../middleware/errorHandler.js";

const router = Router();

router.use(auth);

router.get(
  "/",
  asyncRoute(async (req, res) => {
    const notifications = await prisma.notification.findMany({
      where: { userId: req.user.id },
      orderBy: { createdAt: "desc" },
      take: 50,
    });
    res.json(notifications);
  }),
);

router.patch(
  "/:id/read",
  asyncRoute(async (req, res) => {
    const notification = await prisma.notification.updateMany({
      where: { id: req.params.id, userId: req.user.id },
      data: { readAt: new Date() },
    });
    res.json({ success: true, notification });
  }),
);

export default router;
