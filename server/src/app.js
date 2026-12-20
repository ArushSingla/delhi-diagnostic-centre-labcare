import express from "express";
import fs from "node:fs";
import prisma from "./config/db.js";
import { config } from "./config/env.js";
import { uploadDir, reportsDir, prescriptionsDir } from "./middleware/upload.js";
import { securityHeaders, corsHandler, apiRateLimiter } from "./middleware/security.js";
import { errorHandler } from "./middleware/errorHandler.js";

// Import Modular Routes
import authRoutes from "./routes/authRoutes.js";
import publicRoutes from "./routes/publicRoutes.js";
import patientRoutes from "./routes/patientRoutes.js";
import dashboardRoutes from "./routes/dashboardRoutes.js";
import patientManagementRoutes from "./routes/patientManagementRoutes.js";
import testRoutes from "./routes/testRoutes.js";
import packageRoutes from "./routes/packageRoutes.js";
import appointmentRoutes from "./routes/appointmentRoutes.js";
import reportRoutes from "./routes/reportRoutes.js";
import notificationRoutes from "./routes/notificationRoutes.js";

const app = express();

// Security Headers & CORS
app.use(securityHeaders);
app.use(corsHandler);

// Body Parser
app.use(express.json({ limit: "5mb" }));
app.use(express.urlencoded({ extended: true, limit: "5mb" }));

// Rate Limiter
app.use("/api", apiRateLimiter);

// Static Uploads Serving
app.use("/uploads", express.static(uploadDir));

// Root Discovery
app.get("/", (_req, res) => {
  res.json({
    success: true,
    service: "Delhi Diagnostic Centre & LabCare Enterprise API",
    status: "online",
    accreditation: "NABL ISO 15189:2012",
    endpoints: {
      health: "/api/health",
      deepHealth: "/api/health/deep",
      documentation: "/api/public/tests",
    },
  });
});

// Standard Liveness Probe
app.get("/api/health", (_req, res) => {
  res.json({
    status: "ok",
    service: "labcare-api",
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
  });
});

// Comprehensive Deep Diagnostic Check
app.get("/api/health/deep", async (_req, res) => {
  const start = Date.now();
  let dbStatus = "unreachable";
  let dbLatencyMs = null;
  let metrics = {};

  try {
    const dbPingStart = Date.now();
    await prisma.$queryRaw`SELECT 1`;
    dbLatencyMs = Date.now() - dbPingStart;
    dbStatus = "connected";

    const [patientCount, apptCount, reportCount, testCount, pkgCount] = await Promise.all([
      prisma.patient.count().catch(() => 0),
      prisma.appointment.count().catch(() => 0),
      prisma.report.count().catch(() => 0),
      prisma.test.count().catch(() => 0),
      prisma.testPackage.count().catch(() => 0),
    ]);

    metrics = {
      patients: patientCount,
      appointments: apptCount,
      reports: reportCount,
      tests: testCount,
      packages: pkgCount,
    };
  } catch (err) {
    dbStatus = `error: ${err.message}`;
  }

  // Storage Check
  const storageOk =
    fs.existsSync(uploadDir) &&
    fs.existsSync(reportsDir) &&
    fs.existsSync(prescriptionsDir);

  const mem = process.memoryUsage();

  res.json({
    status: dbStatus === "connected" ? "healthy" : "degraded",
    service: "Delhi Diagnostic Centre LabCare API",
    timestamp: new Date().toISOString(),
    responseTimeMs: Date.now() - start,
    uptimeSeconds: Math.floor(process.uptime()),
    database: {
      status: dbStatus,
      latencyMs: dbLatencyMs,
      provider: "postgresql",
    },
    storage: {
      status: storageOk ? "ok" : "warning",
      uploadDir,
      reportsDir,
      prescriptionsDir,
    },
    features: {
      aiAssistant: Boolean(config.groqApiKey) ? "live (Groq LLM)" : "active (clinical rule engine fallback)",
      paymentGateway: Boolean(config.razorpayKeyId) && !config.razorpayKeyId.includes("your_key_id") ? "live" : "development mock mode",
      notifications: Boolean(config.smtp.host) ? "smtp active" : "local simulation mode",
    },
    system: {
      nodeVersion: process.version,
      platform: process.platform,
      memory: {
        rssMb: Math.round(mem.rss / (1024 * 1024)),
        heapUsedMb: Math.round(mem.heapUsed / (1024 * 1024)),
      },
    },
    metrics,
  });
});

// Mount Modular API Routes
app.use("/api/auth", authRoutes);
app.use("/api/public", publicRoutes);
app.use("/api/patient", patientRoutes);
app.use("/api/dashboard", dashboardRoutes);
app.use("/api", patientManagementRoutes);
app.use("/api/tests", testRoutes);
app.use("/api/packages", packageRoutes);
app.use("/api/appointments", appointmentRoutes);
app.use("/api/reports", reportRoutes);
app.use("/api/notifications", notificationRoutes);

// 404 Fallback Handler
app.use((req, res) => {
  res.status(404).json({ error: `API route not found: ${req.method} ${req.originalUrl}` });
});

// Centralized Error Handling Middleware
app.use(errorHandler);

export default app;
