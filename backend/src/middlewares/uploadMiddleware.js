import fs from "fs";
import multer from "multer";
import os from "os";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Serverless platforms (e.g. Vercel) only allow writes to the temp directory
const IS_SERVERLESS = Boolean(process.env.VERCEL);

export const UPLOAD_DIR = IS_SERVERLESS
  ? path.join(os.tmpdir(), "campusmatrix-uploads")
  : path.resolve(__dirname, "../../uploads");

if (!IS_SERVERLESS) {
  try {
    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
  } catch (err) {
    console.warn(`Could not create upload directory (${UPLOAD_DIR}):`, err.message);
  }
}

export const decodeOriginalName = (name) => {
  try {
    return Buffer.from(String(name || ""), "latin1").toString("utf8");
  } catch {
    return String(name || "");
  }
};

// 1. Storage config
// Vercel has a read-only filesystem, so files are kept in memory and persisted to MongoDB
const storage = IS_SERVERLESS
  ? multer.memoryStorage()
  : multer.diskStorage({
      destination: (req, file, cb) => {
        fs.mkdirSync(UPLOAD_DIR, { recursive: true });
        cb(null, UPLOAD_DIR); // upload file path
      },
      filename: (req, file, cb) => {
        const cleanName = decodeOriginalName(file.originalname).replace(/[\\/]/g, "_");
        cb(null, `${Date.now()}-${cleanName}`);
      }
    });

// 2. File filter (Security) - PDF, Docs, PowerPoint, Images
const fileFilter = (req, file, cb) => {
  const allowedTypes = /jpeg|jpg|png|pdf|doc|docx|ppt|pptx/;
  const extname = allowedTypes.test(path.extname(file.originalname).toLowerCase());

  if (extname) {
    return cb(null, true);
  } else {
    cb(new Error("Only images, PDFs, Word, and PowerPoint files are allowed!"));
  }
};

// Vercel functions reject request bodies larger than ~4.5 MB
const MAX_FILE_SIZE = IS_SERVERLESS ? 4 * 1024 * 1024 : 5 * 1024 * 1024;

export const upload = multer({
  storage,
  limits: { fileSize: MAX_FILE_SIZE },
  fileFilter
});
