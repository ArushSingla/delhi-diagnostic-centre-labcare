import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import prisma from "../src/config/db.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const backupDir = path.join(__dirname, "../backups");

async function restoreBackup() {
  if (!fs.existsSync(backupDir)) {
    console.error("No backups directory found.");
    process.exit(1);
  }

  const files = fs
    .readdirSync(backupDir)
    .filter((f) => f.endsWith(".json"))
    .sort()
    .reverse();

  if (files.length === 0) {
    console.error("No backup snapshots found in server/backups/.");
    process.exit(1);
  }

  const targetFile = process.argv[2] ? path.resolve(process.argv[2]) : path.join(backupDir, files[0]);
  console.log(`\nRestoring database snapshot from: ${targetFile}`);

  try {
    const raw = fs.readFileSync(targetFile, "utf-8");
    const payload = JSON.parse(raw);
    const { data } = payload;

    console.log(`Snapshot Meta: Exported at ${payload.meta?.exportedAt}`);

    // Restore sequentially with upserts to prevent key collisions
    if (data.users?.length) {
      for (const u of data.users) {
        await prisma.user.upsert({
          where: { id: u.id },
          update: { name: u.name, email: u.email, passwordHash: u.passwordHash, role: u.role },
          create: u,
        });
      }
      console.log(`✓ Restored ${data.users.length} User accounts`);
    }

    if (data.patients?.length) {
      for (const p of data.patients) {
        await prisma.patient.upsert({
          where: { id: p.id },
          update: {
            patientCode: p.patientCode,
            fullName: p.fullName,
            phone: p.phone,
            email: p.email,
            gender: p.gender,
            address: p.address,
            userId: p.userId,
          },
          create: p,
        });
      }
      console.log(`✓ Restored ${data.patients.length} Patient profiles`);
    }

    if (data.tests?.length) {
      for (const t of data.tests) {
        await prisma.test.upsert({
          where: { id: t.id },
          update: {
            code: t.code,
            name: t.name,
            category: t.category,
            pricePaise: t.pricePaise,
            sampleType: t.sampleType,
            preparation: t.preparation,
            turnaroundHours: t.turnaroundHours,
            active: t.active,
          },
          create: t,
        });
      }
      console.log(`✓ Restored ${data.tests.length} Diagnostic Tests`);
    }

    if (data.packages?.length) {
      for (const pkg of data.packages) {
        await prisma.testPackage.upsert({
          where: { id: pkg.id },
          update: { name: pkg.name, pricePaise: pkg.pricePaise, description: pkg.description, active: pkg.active },
          create: pkg,
        });
      }
      console.log(`✓ Restored ${data.packages.length} Health Packages`);
    }

    console.log("\n=======================================================");
    console.log("✓ Database snapshot restore completed successfully!");
    console.log("=======================================================\n");
  } catch (err) {
    console.error("❌ Restore error:", err.message);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

restoreBackup();
