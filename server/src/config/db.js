import dotenv from "dotenv";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PrismaClient } from "@prisma/client";

if (!process.env.DATABASE_URL) {
  dotenv.config();
  for (const candidate of [
    path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../.env"),
    path.resolve(process.cwd(), "server/.env"),
  ]) {
    if (fs.existsSync(candidate)) {
      dotenv.config({ path: candidate });
    }
  }
}

// Singleton pattern — reuse connection across serverless invocations
const globalForPrisma = globalThis;

const prisma = globalForPrisma._prisma ?? new PrismaClient({
  log: process.env.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  datasources: {
    db: {
      url: process.env.DATABASE_URL,
    },
  },
});

if (process.env.NODE_ENV !== "production") {
  globalForPrisma._prisma = prisma;
}

export default prisma;
