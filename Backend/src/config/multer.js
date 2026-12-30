const crypto = require("node:crypto");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const multer = require("multer");
const {
  ALLOWED_IMAGE_EXTENSIONS,
  ALLOWED_VIDEO_EXTENSIONS,
} = require("../utils/fileSecurity");

const storage = multer.memoryStorage();

// Isolated OS temp directory for multi-file property media uploads (avoids RAM buffering/OOM)
const TEMP_MEDIA_DIR = path.join(os.tmpdir(), "propnexa-uploads");

const ensureTempMediaDir = () => {
  fs.mkdirSync(TEMP_MEDIA_DIR, { recursive: true });
};

const propertyMediaDiskStorage = multer.diskStorage({
  destination: (req, file, cb) => {
    try {
      ensureTempMediaDir();
      cb(null, TEMP_MEDIA_DIR);
    } catch (err) {
      cb(err);
    }
  },
  filename: (req, file, cb) => {
    const rawExt = path.extname(String(file.originalname || "")).toLowerCase();
    const safeExt =
      ALLOWED_IMAGE_EXTENSIONS.has(rawExt) || ALLOWED_VIDEO_EXTENSIONS.has(rawExt)
        ? rawExt
        : "";
    cb(null, `${crypto.randomUUID()}${safeExt}`);
  },
});

const cleanupTempFiles = async (files) => {
  const list = [];
  if (Array.isArray(files)) {
    list.push(...files);
  } else if (files && typeof files === "object") {
    for (const group of Object.values(files)) {
      if (Array.isArray(group)) list.push(...group);
    }
  }

  await Promise.allSettled(
    list
      .map((file) => file?.path)
      .filter((filePath) => typeof filePath === "string" && filePath.length > 0)
      .map((filePath) => fs.promises.unlink(filePath))
  );
};

const ALLOWED_IMAGE_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
]);

const ALLOWED_VIDEO_MIME_TYPES = new Set([
  "video/mp4",
  "video/webm",
  "video/quicktime",
]);

const imageOnlyFilter = (req, file, cb) => {
  const ext = path.extname(String(file.originalname || "")).toLowerCase();
  const mimeOk = ALLOWED_IMAGE_MIME_TYPES.has(file.mimetype);
  const extOk = !ext || ALLOWED_IMAGE_EXTENSIONS.has(ext);

  if (mimeOk && extOk) {
    cb(null, true);
  } else {
    const err = new Error(
      "Only JPG, JPEG, PNG, WEBP and AVIF images are allowed"
    );
    err.statusCode = 400;
    cb(err, false);
  }
};

const propertyMediaFilter = (req, file, cb) => {
  const ext = path.extname(String(file.originalname || "")).toLowerCase();

  if (file.fieldname === "videos") {
    const mimeOk = ALLOWED_VIDEO_MIME_TYPES.has(file.mimetype);
    const extOk = !ext || ALLOWED_VIDEO_EXTENSIONS.has(ext);
    if (mimeOk && extOk) {
      return cb(null, true);
    }
    const err = new Error("Only MP4, WEBM and MOV videos are allowed");
    err.statusCode = 400;
    return cb(err, false);
  }

  return imageOnlyFilter(req, file, cb);
};

// Existing default export preserved for backward compatibility
const upload = multer({
  storage,
  fileFilter: imageOnlyFilter,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB max per image
    files: 5,
    fields: 30,
  },
});

// Owner property workflow: up to 20 images (5 MB each checked in controller) + up to 2 videos (50 MB max)
// Streams directly to an isolated OS temp directory instead of holding multi-file buffers in RAM
upload.propertyMediaUpload = multer({
  storage: propertyMediaDiskStorage,
  fileFilter: propertyMediaFilter,
  limits: {
    fileSize: 50 * 1024 * 1024, // Per-image 5 MB limit enforced in controller
    files: 22,
    fields: 60,
  },
});

// Middleware ensuring disk temp files are deleted after response completes or aborts
upload.cleanupTempFiles = cleanupTempFiles;
upload.cleanupTempFilesOnComplete = (req, res, next) => {
  let cleaned = false;
  const runCleanup = () => {
    if (cleaned) return;
    cleaned = true;
    cleanupTempFiles(req.files).catch(() => {});
  };
  res.on("finish", runCleanup);
  res.on("close", runCleanup);
  next();
};
upload.TEMP_MEDIA_DIR = TEMP_MEDIA_DIR;

// User profile photo upload (1 image, max 5 MB)
upload.profilePhotoUpload = multer({
  storage,
  fileFilter: imageOnlyFilter,
  limits: {
    fileSize: 5 * 1024 * 1024,
    files: 1,
    fields: 10,
  },
});

module.exports = upload;
