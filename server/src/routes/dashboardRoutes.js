import { Router } from "express";
import prisma from "../config/db.js";
import { auth, staffOnly, adminOnly } from "../middleware/auth.js";
import { asyncRoute } from "../middleware/errorHandler.js";
import { csvCell } from "../utils/sanitize.js";

const router = Router();

router.use(auth, staffOnly);

// ----------------------------------------------------
// Dashboard Metrics & 7-Day Revenue Analytics (SQL Aggregates)
// ----------------------------------------------------
router.get(
  "/",
  asyncRoute(async (_req, res) => {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const monthStart = new Date();
    monthStart.setDate(1);
    monthStart.setHours(0, 0, 0, 0);

    const sevenDaysAgo = new Date();
    sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 6);
    sevenDaysAgo.setHours(0, 0, 0, 0);

    const [
      patientCount,
      testCount,
      reportsPending,
      appointmentsToday,
      todayAgg,
      monthAgg,
      totalAgg,
      dailyRows,
    ] = await Promise.all([
      prisma.patient.count(),
      prisma.test.count({ where: { active: true } }),
      prisma.report.count({ where: { status: { in: ["DRAFT", "PROCESSING", "SUBMITTED"] } } }),
      prisma.appointment.count({
        where: {
          scheduledAt: { gte: todayStart },
          status: { in: ["REQUESTED", "CONFIRMED"] },
        },
      }),
      prisma.appointment.aggregate({
        where: { createdAt: { gte: todayStart }, paymentStatus: "PAID" },
        _sum: { paymentAmountPaise: true },
      }),
      prisma.appointment.aggregate({
        where: { createdAt: { gte: monthStart }, paymentStatus: "PAID" },
        _sum: { paymentAmountPaise: true },
      }),
      prisma.appointment.aggregate({
        where: { paymentStatus: "PAID" },
        _sum: { paymentAmountPaise: true },
      }),
      prisma.$queryRaw`
        SELECT DATE_TRUNC('day', "createdAt") AS day,
               COALESCE(SUM("paymentAmountPaise"), 0)::bigint AS total
        FROM "Appointment"
        WHERE "createdAt" >= ${sevenDaysAgo}
        GROUP BY 1
        ORDER BY 1 ASC
      `,
    ]);

    const todayRevenuePaise = Number(todayAgg._sum.paymentAmountPaise || 0);
    const monthRevenuePaise = Number(monthAgg._sum.paymentAmountPaise || 0);
    const totalRevenuePaise = Number(totalAgg._sum.paymentAmountPaise || 0);

    // Map aggregated SQL rows into the last 7 calendar days
    const dailyMap = new Map();
    for (const row of dailyRows || []) {
      const key = new Date(row.day).toISOString().slice(0, 10);
      dailyMap.set(key, Number(row.total || 0));
    }

    const revenueTrend = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const key = d.toISOString().slice(0, 10);
      const dayName = d.toLocaleDateString("en-IN", { weekday: "short" });
      revenueTrend.push({
        day: dayName,
        revenue: Math.round((dailyMap.get(key) || 0) / 100),
      });
    }

    // Recent appointments for dashboard cards (non-blocking)
    let recentAppointments = [];
    let recentPatients = [];
    try {
      [recentAppointments, recentPatients] = await Promise.all([
        prisma.appointment.findMany({
          where: { scheduledAt: { gte: todayStart } },
          orderBy: { scheduledAt: "asc" },
          take: 8,
          include: {
            patient: { select: { fullName: true, phone: true } },
            requestedTests: { include: { test: { select: { name: true } } } },
          },
        }),
        prisma.patient.findMany({
          orderBy: { createdAt: "desc" },
          take: 8,
          select: { id: true, patientCode: true, fullName: true, phone: true, gender: true, address: true, createdAt: true },
        }),
      ]);
    } catch (e) {
      console.warn("Dashboard extras failed:", e?.message);
    }

    res.json({
      patients: patientCount,
      tests: testCount,
      reportsPending,
      appointmentsToday,
      todayRevenuePaise,
      monthRevenuePaise,
      totalRevenuePaise,
      revenueTrend,
      recentAppointments,
      recentPatients,
    });
  }),
);

// ----------------------------------------------------
// Streaming Paginated CSV Data Export Engine (Formula-Injection Safe)
// ----------------------------------------------------
const EXPORT_BATCH_SIZE = 500;

router.get(
  "/export",
  adminOnly,
  asyncRoute(async (req, res) => {
    const type = req.query.type || "appointments";
    const dateStr = new Date().toISOString().slice(0, 10);

    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Cache-Control", "private, no-store");

    if (type === "patients") {
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="labcare-patients-${dateStr}.csv"`,
      );
      res.write("UHID,Full Name,Phone,Email,Gender,Address,Registered At\n");

      let cursor = undefined;
      while (true) {
        const batch = await prisma.patient.findMany({
          take: EXPORT_BATCH_SIZE,
          ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
          orderBy: { id: "asc" },
        });
        if (!batch.length) break;

        for (const p of batch) {
          res.write(
            [
              csvCell(p.patientCode),
              csvCell(p.fullName),
              csvCell(p.phone),
              csvCell(p.email || ""),
              csvCell(p.gender || ""),
              csvCell(p.address || ""),
              csvCell(new Date(p.createdAt).toISOString()),
            ].join(",") + "\n",
          );
        }
        if (batch.length < EXPORT_BATCH_SIZE) break;
        cursor = batch[batch.length - 1].id;
      }

      return res.end();
    }

    // Default: Appointments CSV (streamed in batches)
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="labcare-appointments-${dateStr}.csv"`,
    );
    res.write(
      "Appointment ID,Patient Name,Phone,UHID,Scheduled Slot,Service Type,Status,Payment Method,Payment Status,Total (INR),Investigations\n",
    );

    let cursor = undefined;
    while (true) {
      const batch = await prisma.appointment.findMany({
        take: EXPORT_BATCH_SIZE,
        ...(cursor ? { skip: 1, cursor: { id: cursor } } : {}),
        include: {
          patient: true,
          requestedTests: { include: { test: true } },
        },
        orderBy: { id: "asc" },
      });
      if (!batch.length) break;

      for (const a of batch) {
        const tests = (a.requestedTests || []).map((t) => t.test?.name).join("; ");
        const isHome = a.notes && a.notes.includes("[HOME PICKUP");
        res.write(
          [
            csvCell(a.id),
            csvCell(a.patient?.fullName || ""),
            csvCell(a.patient?.phone || ""),
            csvCell(a.patient?.patientCode || ""),
            csvCell(new Date(a.scheduledAt).toISOString()),
            csvCell(isHome ? "Home Pickup" : "Centre Visit"),
            csvCell(a.status),
            csvCell(a.paymentMethod),
            csvCell(a.paymentStatus),
            csvCell(((a.paymentAmountPaise || 0) / 100).toFixed(2)),
            csvCell(tests),
          ].join(",") + "\n",
        );
      }
      if (batch.length < EXPORT_BATCH_SIZE) break;
      cursor = batch[batch.length - 1].id;
    }

    res.end();
  }),
);

export default router;
