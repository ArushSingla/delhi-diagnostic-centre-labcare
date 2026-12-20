import fs from "node:fs";
import bcrypt from "bcryptjs";
import prisma from "./db.js";
import { uploadDir, prescriptionsDir, reportsDir } from "../middleware/upload.js";

/**
 * Ensures all required file upload directories exist on disk
 */
export function ensureStorageDirectories() {
  for (const dir of [uploadDir, prescriptionsDir, reportsDir]) {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }
}

async function ensureBootstrapAccount({ role, envEmailKey, envPasswordKey, defaultName, defaultEmail }) {
  const count = await prisma.user.count({ where: { role } });
  if (count > 0) return;

  const password = process.env[envPasswordKey] || "";
  if (!password) {
    console.warn(`⚠️ No ${role} user found. Set ${envPasswordKey} (min 8 chars) to bootstrap one, or run npm run seed.`);
    return;
  }
  if (password.length < 8) {
    console.warn(`⚠️ ${envPasswordKey} must be at least 8 characters; skipping ${role} bootstrap.`);
    return;
  }

  const email = (process.env[envEmailKey] || defaultEmail).toLowerCase().trim();
  const passwordHash = await bcrypt.hash(password, 12);
  await prisma.user.create({
    data: { name: defaultName, email, passwordHash, role },
  });
  console.log(`✓ Created bootstrap ${role} account.`);
}

/**
 * Startup check: ensures upload folders exist, verifies DB connectivity,
 * and checks for required accounts/catalogues without hardcoded secrets or seed lists.
 */
export async function bootstrapDatabase() {
  try {
    ensureStorageDirectories();
    await prisma.$queryRaw`SELECT 1`;

    await ensureBootstrapAccount({
      role: "ADMIN",
      envEmailKey: "ADMIN_BOOTSTRAP_EMAIL",
      envPasswordKey: "ADMIN_BOOTSTRAP_PASSWORD",
      defaultName: "Lab Administrator",
      defaultEmail: "admin@labcare.local",
    });

    await ensureBootstrapAccount({
      role: "LAB_TECHNICIAN",
      envEmailKey: "TECH_BOOTSTRAP_EMAIL",
      envPasswordKey: "TECH_BOOTSTRAP_PASSWORD",
      defaultName: "Senior Lab Technologist",
      defaultEmail: "technician@labcare.local",
    });

    const [testCount, pkgCount] = await Promise.all([
      prisma.test.count(),
      prisma.testPackage.count(),
    ]);
    if (testCount === 0 || pkgCount === 0) {
      console.warn(
        `⚠️ Diagnostic catalogue is empty (tests: ${testCount}, packages: ${pkgCount}). Run "npm run seed" to populate initial data.`,
      );
    }

    return { success: true };
  } catch (err) {
    console.warn("⚠️ Database bootstrap warning:", err.message);
    return { success: false, error: err.message };
  }
}
