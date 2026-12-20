import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import prisma from "../src/config/db.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const backupDir = path.join(__dirname, "../backups");

if (!fs.existsSync(backupDir)) {
  fs.mkdirSync(backupDir, { recursive: true });
}

async function createBackup() {
  const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
  const filename = `labcare_backup_${timestamp}.json`;
  const filePath = path.join(backupDir, filename);

  console.log(`\nStarting LabCare database snapshot backup...`);

  try {
    const [
      users,
      patients,
      tests,
      packages,
      appointments,
      appointmentTests,
      reports,
      reportTests,
      notifications,
      auditLogs,
      aiExplanations,
    ] = await Promise.all([
      prisma.user.findMany(),
      prisma.patient.findMany(),
      prisma.test.findMany(),
      prisma.testPackage.findMany(),
      prisma.appointment.findMany(),
      prisma.appointmentTest.findMany(),
      prisma.report.findMany(),
      prisma.reportTest.findMany(),
      prisma.notification.findMany(),
      prisma.auditLog.findMany(),
      prisma.aIExplanation.findMany(),
    ]);

    const backupPayload = {
      meta: {
        exportedAt: new Date().toISOString(),
        version: "1.0.0",
        engine: "PostgreSQL Prisma",
      },
      counts: {
        users: users.length,
        patients: patients.length,
        tests: tests.length,
        packages: packages.length,
        appointments: appointments.length,
        reports: reports.length,
      },
      data: {
        users,
        patients,
        tests,
        packages,
        appointments,
        appointmentTests,
        reports,
        reportTests,
        notifications,
        auditLogs,
        aiExplanations,
      },
    };

    fs.writeFileSync(filePath, JSON.stringify(backupPayload, null, 2), "utf-8");
    const stats = fs.statSync(filePath);

    console.log(`✓ Database snapshot created successfully!`);
    console.log(`  File: ${filePath}`);
    console.log(`  Size: ${Math.round(stats.size / 1024)} KB`);
    console.log(`  Records: ${patients.length} patients, ${appointments.length} appointments, ${reports.length} reports\n`);
  } catch (err) {
    console.error("❌ Backup failed:", err.message);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

createBackup();
