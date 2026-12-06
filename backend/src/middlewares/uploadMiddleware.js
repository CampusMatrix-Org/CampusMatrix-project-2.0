import fs from "fs";
import os from "os";
import multer from "multer";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

// Serverless platforms (Vercel) mount the deployment read-only. Use the OS temp
// directory there; the controller also stores the file bytes in MongoDB, which
// is the durable copy used for previews/downloads after the temp file is gone.
const defaultUploadDir = process.env.VERCEL
  ? path.join(os.tmpdir(), "campusmatrix-uploads")
  : path.resolve(__dirname, "../../uploads");

export const UPLOAD_DIR = process.env.UPLOAD_DIR
  ? path.resolve(process.env.UPLOAD_DIR)
  : defaultUploadDir;

try {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
} catch (error) {
  console.warn(`Could not create upload directory ${UPLOAD_DIR}: ${error.message}`);
}

export const decodeOriginalName = (name) => {
  try {
    return Buffer.from(String(name || ""), "latin1").toString("utf8");
  } catch {
    return String(name || "");
  }
};

// 1. Storage config
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    try {
      fs.mkdirSync(UPLOAD_DIR, { recursive: true });
      cb(null, UPLOAD_DIR); // upload file path
    } catch (error) {
      cb(error);
    }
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

export const upload = multer({
  storage,
  limits: { fileSize: 4 * 1024 * 1024 }, // Max 4MB (Vercel caps request bodies at 4.5MB)
  fileFilter
});
