import express from "express";
import fs from "node:fs";
import prisma from "./config/db.js";
import { config } from "./config/env.js";
import {
  uploadDir,
  reportsDir,
  prescriptionsDir,
  resolveSafeUploadPath,
} from "./middleware/upload.js";
import {
  securityHeaders,
  corsHandler,
  compressResponse,
  apiRateLimiter,
} from "./middleware/security.js";
import { auth, adminOnly, staffOnly } from "./middleware/auth.js";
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

// Trust first reverse proxy (Nginx / Docker / load balancer) for accurate client IPs in rate limiting
app.set("trust proxy", 1);

// Security Headers, CORS & Response Compression
app.use(securityHeaders);
app.use(corsHandler);
app.use(compressResponse);

// Body Parser (capture raw bytes for webhook HMAC verification)
app.use(
  express.json({
    limit: "5mb",
    verify: (req, _res, buf) => {
      if (buf && buf.length) {
        req.rawBody = buf;
      }
    },
  }),
);
app.use(express.urlencoded({ extended: true, limit: "5mb" }));

// Rate Limiter
app.use("/api", apiRateLimiter);

// Authenticated File Access (replaces public static /uploads serving)
app.get("/api/files/:bucket/:filename", auth, staffOnly, (req, res) => {
  const { bucket, filename } = req.params;
  const baseDir =
    bucket === "prescriptions"
      ? prescriptionsDir
      : bucket === "reports"
        ? reportsDir
        : null;
  if (!baseDir) {
    return res.status(404).json({ error: "File bucket not found" });
  }
  const safePath = resolveSafeUploadPath(baseDir, filename);
  if (!safePath || !fs.existsSync(safePath)) {
    return res.status(404).json({ error: "Requested file not found" });
  }
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Cache-Control", "private, no-store");
  return res.sendFile(safePath);
});

// Root Discovery
app.get("/", (_req, res) => {
  res.json({
    success: true,
    service: "Delhi Diagnostic Centre & LabCare Enterprise API",
    status: "online",
    accreditation: "NABL ISO 15189:2012",
    endpoints: {
      health: "/api/health",
      documentation: "/api/public/tests",
    },
  });
});

// Public Liveness Probe (minimal, no internal paths or DB counts)
app.get("/api/health", (_req, res) => {
  res.json({
    status: "ok",
    service: "labcare-api",
    timestamp: new Date().toISOString(),
  });
});

// Admin-Only Deep Diagnostic Check (no filesystem paths or raw error strings leaked)
app.get("/api/health/deep", auth, adminOnly, async (_req, res) => {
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
    console.error("Deep health DB check failed:", err?.message || err);
    dbStatus = "error";
  }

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
    },
    features: {
      aiAssistant: Boolean(config.groqApiKey) ? "live" : "rule-engine-fallback",
      paymentGateway:
        Boolean(config.razorpayKeyId) && !config.razorpayKeyId.includes("your_key_id")
          ? "live"
          : "mock",
      notifications: Boolean(config.smtp.host) ? "smtp" : "simulation",
    },
    memory: {
      rssMb: Math.round(mem.rss / (1024 * 1024)),
      heapUsedMb: Math.round(mem.heapUsed / (1024 * 1024)),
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
