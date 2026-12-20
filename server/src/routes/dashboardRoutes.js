import { Router } from "express";
import prisma from "../config/db.js";
import { auth, staffOnly, adminOnly } from "../middleware/auth.js";
import { asyncRoute } from "../middleware/errorHandler.js";

const router = Router();

router.use(auth, staffOnly);

// ----------------------------------------------------
// Dashboard Metrics & 7-Day Revenue Analytics
// ----------------------------------------------------
router.get(
  "/",
  asyncRoute(async (req, res) => {
    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);

    const monthStart = new Date();
    monthStart.setDate(1);
    monthStart.setHours(0, 0, 0, 0);

    const [
      patientCount,
      testCount,
      reportsPending,
      appointmentsToday,
      todayAppts,
      monthAppts,
      allAppts,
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
      prisma.appointment.findMany({
        where: { createdAt: { gte: todayStart } },
        select: { paymentAmountPaise: true, paymentStatus: true },
      }),
      prisma.appointment.findMany({
        where: { createdAt: { gte: monthStart } },
        select: { paymentAmountPaise: true, paymentStatus: true },
      }),
      prisma.appointment.findMany({
        select: { paymentAmountPaise: true, paymentStatus: true, createdAt: true },
      }),
    ]);

    const todayRevenuePaise = todayAppts.reduce((sum, a) => sum + (a.paymentAmountPaise || 0), 0);
    const monthRevenuePaise = monthAppts.reduce((sum, a) => sum + (a.paymentAmountPaise || 0), 0);
    const totalRevenuePaise = allAppts.reduce((sum, a) => sum + (a.paymentAmountPaise || 0), 0);

    // 7-day revenue trend calculation
    const revenueTrend = [];
    for (let i = 6; i >= 0; i--) {
      const d = new Date();
      d.setDate(d.getDate() - i);
      const dayStart = new Date(d);
      dayStart.setHours(0, 0, 0, 0);
      const dayEnd = new Date(d);
      dayEnd.setHours(23, 59, 59, 999);

      const dayName = d.toLocaleDateString("en-IN", { weekday: "short" });
      const dayRev = allAppts
        .filter((a) => a.createdAt >= dayStart && a.createdAt <= dayEnd)
        .reduce((sum, a) => sum + (a.paymentAmountPaise || 0), 0);

      revenueTrend.push({
        day: dayName,
        revenue: Math.round(dayRev / 100),
      });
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
    });
  }),
);

// ----------------------------------------------------
// CSV Data Export Engine (/api/dashboard/export)
// ----------------------------------------------------
router.get(
  "/export",
  adminOnly,
  asyncRoute(async (req, res) => {
    const type = req.query.type || "appointments";
    const dateStr = new Date().toISOString().slice(0, 10);

    if (type === "patients") {
      const patients = await prisma.patient.findMany({
        orderBy: { createdAt: "desc" },
      });

      const header = "UHID,Full Name,Phone,Email,Gender,Address,Registered At\n";
      const rows = patients
        .map(
          (p) =>
            `"${p.patientCode}","${p.fullName}","${p.phone}","${p.email || ""}","${p.gender || ""}","${(p.address || "").replace(/"/g, '""')}","${new Date(p.createdAt).toISOString()}"`,
        )
        .join("\n");

      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader("Content-Disposition", `attachment; filename="labcare-patients-${dateStr}.csv"`);
      return res.send(header + rows);
    }

    // Default: Appointments CSV
    const appointments = await prisma.appointment.findMany({
      include: {
        patient: true,
        requestedTests: { include: { test: true } },
      },
      orderBy: { scheduledAt: "desc" },
    });

    const header = "Appointment ID,Patient Name,Phone,UHID,Scheduled Slot,Service Type,Status,Payment Method,Payment Status,Total (INR),Investigations\n";
    const rows = appointments
      .map((a) => {
        const tests = (a.requestedTests || []).map((t) => t.test?.name).join("; ");
        const isHome = a.notes && a.notes.includes("[HOME PICKUP");
        return `"${a.id}","${a.patient?.fullName || ""}","${a.patient?.phone || ""}","${a.patient?.patientCode || ""}","${new Date(a.scheduledAt).toISOString()}","${isHome ? "Home Pickup" : "Centre Visit"}","${a.status}","${a.paymentMethod}","${a.paymentStatus}","${(a.paymentAmountPaise / 100).toFixed(2)}","${tests.replace(/"/g, '""')}"`;
      })
      .join("\n");

    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="labcare-appointments-${dateStr}.csv"`);
    res.send(header + rows);
  }),
);

export default router;
