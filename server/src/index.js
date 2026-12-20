import app from "./app.js";
import { config } from "./config/env.js";
import prisma from "./config/db.js";
import { bootstrapDatabase } from "./config/dbBootstrap.js";

const port = config.port;

// Process-level unhandled error resilience
process.on("unhandledRejection", (reason, promise) => {
  console.error("⚠️ Unhandled Promise Rejection at:", promise, "reason:", reason);
});

process.on("uncaughtException", (err) => {
  console.error("🚨 Uncaught Exception occurred — shutting down safely:", err);
  prisma.$disconnect().catch(() => {}).finally(() => process.exit(1));
});

async function startServer() {
  // Self-heal and verify database readiness before listening
  console.log("Checking database connection and seeding core catalogues...");
  await bootstrapDatabase();

  const server = app.listen(port, () => {
    console.log(`=======================================================`);
    console.log(`✓ Delhi Diagnostic Centre & LabCare Server Online`);
    console.log(`✓ API Endpoint: http://localhost:${port}`);
    console.log(`✓ Deep Diagnostics: http://localhost:${port}/api/health/deep`);
    console.log(`✓ Database: PostgreSQL (Prisma ORM Connected)`);
    console.log(`✓ Architecture: Modular Express Enterprise Service`);
    console.log(`✓ Security: Helmet Headers, Rate Limiting & Auth Guards Active`);
    console.log(`=======================================================`);
  });

  // Robust Error Handling for Port Conflicts
  server.on("error", (err) => {
    if (err.code === "EADDRINUSE") {
      console.error(`\n❌ ERROR: Port ${port} is already in use by another running process.`);
      console.error(`To free port ${port}, you can run: kill -9 $(lsof -t -i :${port})`);
      process.exit(1);
    } else {
      console.error("Server error:", err);
    }
  });

  // Graceful Shutdown Signals
  async function handleShutdown(signal) {
    console.log(`\nReceived ${signal}. Shutting down laboratory API gracefully...`);
    server.close(async () => {
      console.log("HTTP server closed.");
      try {
        await prisma.$disconnect();
        console.log("Database connection released.");
      } catch (e) {
        console.error("Error during database disconnect:", e);
      }
      process.exit(0);
    });

    // Force exit if shutdown hangs
    setTimeout(() => {
      console.error("Forced shutdown after timeout.");
      process.exit(1);
    }, 5000);
  }

  process.on("SIGTERM", () => handleShutdown("SIGTERM"));
  process.on("SIGINT", () => handleShutdown("SIGINT"));
}

startServer();
