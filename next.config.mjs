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
    // Ensure a single copy of React Router (and client React) is bundled across
    // app/ and client/src/ even when client/node_modules is present locally.
    // Never alias `react` on the server — Next.js needs its bundled RSC React.
    config.resolve.alias = {
      ...config.resolve.alias,
      "react-router-dom": path.resolve(__dirname, "node_modules/react-router-dom"),
      "lucide-react": path.resolve(__dirname, "node_modules/lucide-react"),
      ...(isServer
        ? {}
        : {
            react: path.resolve(__dirname, "node_modules/react"),
            "react-dom": path.resolve(__dirname, "node_modules/react-dom"),
          }),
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
