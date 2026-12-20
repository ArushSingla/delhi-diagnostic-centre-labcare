import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

const SERVER_EXTERNALS = [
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
];

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  outputFileTracingRoot: __dirname,
  serverExternalPackages: SERVER_EXTERNALS,
  outputFileTracingIncludes: {
    "/api/**": [
      "./server/prisma/**/*",
      "./server/src/**/*",
      "./node_modules/pdfkit/js/data/**/*",
      "./node_modules/.prisma/client/**/*",
      "./server/node_modules/.prisma/client/**/*",
    ],
  },
  webpack: (config, { isServer }) => {
    if (isServer) {
      const existing = Array.isArray(config.externals)
        ? config.externals
        : config.externals
          ? [config.externals]
          : [];
      config.externals = [
        ...existing,
        ({ request }, callback) => {
          if (request === "pdfkit") {
            return callback(null, `commonjs ${request}`);
          }
          callback();
        },
      ];
    }
    return config;
  },
};

export default nextConfig;
