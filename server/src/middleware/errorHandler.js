import { config } from "../config/env.js";

export function errorHandler(err, _req, res, _next) {
  console.error("Unhandled Server Error:", err?.message || err);

  if (err?.statusCode && ((err.statusCode >= 400 && err.statusCode < 500) || err.statusCode === 503)) {
    return res.status(err.statusCode).json({ error: err.message });
  }

  // Prisma unique constraint violation (P2002)
  if (err?.code === "P2002") {
    return res.status(409).json({ error: "A record with this unique value already exists" });
  }

  // Prisma record not found (P2025)
  if (err?.code === "P2025") {
    return res.status(404).json({ error: "The requested record was not found in the laboratory database" });
  }

  // Multer upload errors
  if (err?.name === "MulterError") {
    if (err.code === "LIMIT_FILE_SIZE") {
      return res.status(413).json({ error: "Uploaded file is too large (Maximum allowed size is 15MB)" });
    }
    return res.status(400).json({ error: "Invalid file upload request" });
  }

  // JWT errors
  if (err?.name === "JsonWebTokenError" || err?.name === "TokenExpiredError") {
    return res.status(401).json({ error: "Session has expired or is invalid. Please sign in again." });
  }

  // Invalid JSON syntax from express.json
  if (err?.type === "entity.parse.failed") {
    return res.status(400).json({ error: "Malformed JSON request body" });
  }

  // Log full error including stack in production for debugging
  console.error("Server Error Detail:", err?.code, err?.meta, err?.stack?.slice(0, 400));

  res.status(500).json({
    error: err?.message || "An unexpected laboratory server error occurred. Please contact support.",
  });
}

export const asyncRoute = (fn) => (req, res, next) =>
  Promise.resolve(fn(req, res, next)).catch(next);
