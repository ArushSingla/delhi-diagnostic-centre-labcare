import multer from "multer";
import path from "node:path";
import crypto from "node:crypto";
import fs from "node:fs";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const uploadDir = process.env.VERCEL
  ? path.join("/tmp", "labcare-uploads")
  : path.join(__dirname, "../../uploads");
export const prescriptionsDir = path.join(uploadDir, "prescriptions");
export const reportsDir = path.join(uploadDir, "reports");

if (!fs.existsSync(prescriptionsDir)) fs.mkdirSync(prescriptionsDir, { recursive: true });
if (!fs.existsSync(reportsDir)) fs.mkdirSync(reportsDir, { recursive: true });

const ALLOWED_EXT_REGEX = /^(jpeg|jpg|png|webp|pdf)$/;
const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "application/pdf",
]);

const storage = multer.diskStorage({
  destination: (_req, file, cb) => {
    if (file.fieldname === "prescription") cb(null, prescriptionsDir);
    else cb(null, reportsDir);
  },
  filename: (_req, file, cb) => {
    const rawExt = path.extname(file.originalname).toLowerCase().replace(".", "");
    const ext = ALLOWED_EXT_REGEX.test(rawExt) ? rawExt : "bin";
    const safeName = `${Date.now()}-${crypto.randomBytes(6).toString("hex")}.${ext}`;
    cb(null, safeName);
  },
});

export const upload = multer({
  storage,
  limits: { fileSize: 15 * 1024 * 1024 }, // 15MB
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase().replace(".", "");
    if (!ALLOWED_EXT_REGEX.test(ext) || !ALLOWED_MIME_TYPES.has(file.mimetype)) {
      const err = new Error("Only image files (JPG, PNG, WebP) and PDFs are permitted");
      err.statusCode = 400;
      return cb(err);
    }
    cb(null, true);
  },
});

/**
 * Validate uploaded file magic bytes on disk to prevent spoofed extensions/MIME types.
 * Returns true if the header bytes match the declared extension, else false.
 */
export function validateFileMagicBytes(filePath) {
  let fd;
  try {
    const ext = path.extname(filePath).toLowerCase().replace(".", "");
    const buf = Buffer.alloc(12);
    fd = fs.openSync(filePath, "r");
    const bytesRead = fs.readSync(fd, buf, 0, 12, 0);
    if (bytesRead < 4) return false;

    if (ext === "pdf") {
      return buf.subarray(0, 5).toString("ascii") === "%PDF-";
    }
    if (ext === "png") {
      return (
        buf[0] === 0x89 &&
        buf[1] === 0x50 &&
        buf[2] === 0x4e &&
        buf[3] === 0x47
      );
    }
    if (ext === "jpg" || ext === "jpeg") {
      return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
    }
    if (ext === "webp") {
      return (
        bytesRead >= 12 &&
        buf.subarray(0, 4).toString("ascii") === "RIFF" &&
        buf.subarray(8, 12).toString("ascii") === "WEBP"
      );
    }
    return false;
  } catch {
    return false;
  } finally {
    if (fd !== undefined) fs.closeSync(fd);
  }
}

/**
 * Safely resolve a filename inside a base directory to prevent path traversal.
 */
export function resolveSafeUploadPath(baseDir, filename) {
  if (!filename || typeof filename !== "string") return null;
  const base = path.basename(filename);
  if (base !== filename || !/^[A-Za-z0-9._-]+$/.test(base)) return null;
  const resolvedBase = path.resolve(baseDir);
  const resolvedTarget = path.resolve(baseDir, base);
  if (!resolvedTarget.startsWith(resolvedBase + path.sep)) return null;
  return resolvedTarget;
}
