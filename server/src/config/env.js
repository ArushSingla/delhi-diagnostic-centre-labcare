import "dotenv/config";

export const config = {
  port: parseInt(process.env.PORT || "4000", 10),
  jwtSecret: process.env.JWT_SECRET || "labcare-default-insecure-secret-key-change-in-production",
  clientOrigin: process.env.CLIENT_ORIGIN || "http://localhost:5173",
  publicAppUrl: process.env.PUBLIC_APP_URL || process.env.CLIENT_ORIGIN || "http://localhost:5173",
  databaseUrl: process.env.DATABASE_URL,
  aiApiUrl: process.env.AI_API_URL || "https://api.groq.com/openai/v1/chat/completions",
  groqApiKey: process.env.GROQ_API_KEY || "",
  aiModel: process.env.AI_MODEL || "openai/gpt-oss-120b",
  razorpayKeyId: process.env.RAZORPAY_KEY_ID || "",
  razorpayKeySecret: process.env.RAZORPAY_KEY_SECRET || "",
  razorpayWebhookSecret: process.env.RAZORPAY_WEBHOOK_SECRET || process.env.RAZORPAY_KEY_SECRET || "",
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
    phone: "+91 98120 44555",
    email: "contact@delhilab.in",
    website: "www.delhilab.in",
    regNo: "DL/LAB/2024/9912",
    nabl: "NABL ISO 15189:2012 COMPLIANT (Certificate #MC-4129)",
    icmr: "ICMR APPROVED",
    gstin: "06AAAAA0000A1Z5",
  },
};
