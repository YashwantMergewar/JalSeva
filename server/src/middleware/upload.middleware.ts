import multer from "multer";
import { ApiError } from "../utils/ApiError.js";

const ALLOWED_MIME_TYPES = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/heic",
  "image/heif",
  "video/mp4",
  "video/quicktime",
  "video/3gpp",
  "video/webm",
  "video/x-matroska",
  "application/pdf",
];

export const MAX_EVIDENCE_FILES = 5;
const MAX_FILE_SIZE = 25 * 1024 * 1024; // 25MB

const storage = multer.memoryStorage();

const fileFilter: multer.Options["fileFilter"] = (_req, file, cb) => {
  if (ALLOWED_MIME_TYPES.includes(file.mimetype)) {
    cb(null, true);
  } else {
    cb(new ApiError(400, `File type ${file.mimetype} is not allowed. Allowed types: JPEG, PNG, WebP, MP4, MOV, PDF`));
  }
};

export const uploadEvidence = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: MAX_FILE_SIZE,
    files: MAX_EVIDENCE_FILES,
  },
}).array("evidence", MAX_EVIDENCE_FILES);
