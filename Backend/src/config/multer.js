const path = require("node:path");
const multer = require("multer");
const { ALLOWED_IMAGE_EXTENSIONS } = require("../utils/fileSecurity");

const storage = multer.memoryStorage();

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
]);

const fileFilter = (req, file, cb) => {
  const ext = path.extname(String(file.originalname || "")).toLowerCase();
  const mimeOk = ALLOWED_MIME_TYPES.has(file.mimetype);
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

const upload = multer({
  storage,
  fileFilter,
  limits: {
    fileSize: 5 * 1024 * 1024, // 5 MB max per image
    files: 5,
    fields: 30,
  },
});

module.exports = upload;
