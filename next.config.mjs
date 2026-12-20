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
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          {
            key: "Cross-Origin-Opener-Policy",
            value: "same-origin-allow-popups",
          },
        ],
      },
    ];
  },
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
    // Ensure a single copy of React Router & icons is bundled across app/ and
    // client/src/ even when client/node_modules is present locally.
    // Never alias `react` or `react-dom` — Next.js 15 App Router requires its
    // bundled React 19 (with React.use / React.cache) on both server and client.
    config.resolve.alias = {
      ...config.resolve.alias,
      "react-router-dom": path.resolve(__dirname, "node_modules/react-router-dom"),
      "lucide-react": path.resolve(__dirname, "node_modules/lucide-react"),
    };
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
