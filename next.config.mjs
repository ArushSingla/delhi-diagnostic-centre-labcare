/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  serverExternalPackages: [
    "@prisma/client",
    "prisma",
    "bcryptjs",
    "cors",
    "dotenv",
    "express",
    "express-rate-limit",
    "helmet",
    "jsonwebtoken",
    "multer",
    "nodemailer",
    "pdfkit",
    "qrcode",
  ],
  outputFileTracingIncludes: {
    "/api/**": ["./server/prisma/**/*", "./server/src/**/*"],
  },
};

export default nextConfig;
