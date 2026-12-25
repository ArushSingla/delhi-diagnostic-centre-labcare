import dotenv from "dotenv";
import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __envDir = path.dirname(fileURLToPath(import.meta.url));
// Load root .env (default cwd) first, then server/.env without overriding existing vars
dotenv.config();
for (const candidate of [
  path.resolve(__envDir, "../../.env"),
  path.resolve(process.cwd(), "server/.env"),
]) {
  if (fs.existsSync(candidate)) {
    dotenv.config({ path: candidate });
  }
}

const isProd = process.env.NODE_ENV === "production";

let jwtSecret = process.env.JWT_SECRET || "";
if (!jwtSecret || jwtSecret.length < 16) {
  if (isProd) {
    throw new Error(
      "FATAL: JWT_SECRET environment variable must be set (minimum 16 characters) in production.",
    );
  }
  jwtSecret = crypto.randomBytes(32).toString("hex");
  console.warn(
    "⚠️ JWT_SECRET is unset or too short; using an ephemeral development secret for this process.",
  );
}

export const config = {
  isProd,
  nodeEnv: process.env.NODE_ENV || "development",
  port: parseInt(process.env.PORT || "4000", 10),
  jwtSecret,
  clientOrigin: process.env.CLIENT_ORIGIN || "http://localhost:5173",
  publicAppUrl: process.env.PUBLIC_APP_URL || process.env.CLIENT_ORIGIN || "http://localhost:5173",
  databaseUrl: process.env.DATABASE_URL,
  googleClientId: (
    process.env.GOOGLE_CLIENT_ID ||
    process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID ||
    ""
  ).trim(),
  aiApiUrl: (process.env.AI_API_URL || "https://api.groq.com/openai/v1/chat/completions").trim(),
  groqApiKey: (process.env.GROQ_API_KEY || "").trim().replace(/^["']|["']$/g, ""),
  aiModel: (process.env.AI_MODEL || "llama-3.3-70b-versatile").trim().replace(/^["']|["']$/g, ""),
  razorpayKeyId: process.env.RAZORPAY_KEY_ID || "",
  razorpayKeySecret: process.env.RAZORPAY_KEY_SECRET || "",
  razorpayWebhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || "",
  smtp: {
    host: process.env.SMTP_HOST || "",
    port: parseInt(process.env.SMTP_PORT || "587", 10),
    user: process.env.SMTP_USER || "",
    pass: process.env.SMTP_PASS || "",
    from: process.env.SMTP_FROM || "Delhi Diagnostic Centre <reports@delhilab.in>",
  },
  labInfo: {
    name: "Delhi Diagnostic Centre & Research Laboratory",
    department: "Department of Clinical Pathology, Biochemistry & Molecular Diagnostics",
    address: "Shop No. 25, Gohana Road, near Bal Bhawan, Rani Talab, Jind, Haryana 126102",
    phone: "+91 93068 48671",
    email: "contact@delhilab.in",
    website: "www.delhilab.in",
    regNo: "DL/LAB/2024/9912",
    nabl: "NABL ISO 15189:2012 COMPLIANT (Certificate #MC-4129)",
    icmr: "ICMR APPROVED",
    gstin: "06AAAAA0000A1Z5",
  },
};
