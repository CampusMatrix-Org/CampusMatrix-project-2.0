import fs from "fs";
import multer from "multer";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

export const UPLOAD_DIR = path.resolve(__dirname, "../../uploads");
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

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

export const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // Max 5MB
  fileFilter
});