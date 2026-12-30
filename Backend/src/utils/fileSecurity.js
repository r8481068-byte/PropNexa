const fs = require("node:fs");

const ALLOWED_IMAGE_EXTENSIONS = new Set([".jpg", ".jpeg", ".png", ".webp", ".avif"]);
const ALLOWED_VIDEO_EXTENSIONS = new Set([".mp4", ".webm", ".mov"]);

/**
 * Verifies actual image file signature (magic bytes) rather than trusting client MIME header.
 * Supports JPEG, PNG, WebP, and AVIF.
 */
const detectImageFormatFromBuffer = (buffer) => {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return null;

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "jpeg";
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return "png";
  }

  // WebP: RIFF....WEBP
  if (
    buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
    buffer.subarray(8, 12).toString("ascii") === "WEBP"
  ) {
    return "webp";
  }

  // AVIF / HEIF ISO BMFF container: bytes 4..8 === 'ftyp', brand contains avif/avis/mif1
  if (buffer.subarray(4, 8).toString("ascii") === "ftyp") {
    const brand = buffer.subarray(8, 12).toString("ascii").toLowerCase();
    if (brand === "avif" || brand === "avis" || brand === "mif1") {
      return "avif";
    }
  }

  return null;
};

const isValidImageBuffer = (buffer) => Boolean(detectImageFormatFromBuffer(buffer));

/**
 * Verifies actual video file signature (magic bytes) rather than trusting client MIME header.
 * Supports MP4, QuickTime MOV (ISO BMFF `ftyp`), and WebM (EBML).
 */
const detectVideoFormatFromBuffer = (buffer) => {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return null;

  // WebM / Matroska: 1A 45 DF A3
  if (
    buffer[0] === 0x1a &&
    buffer[1] === 0x45 &&
    buffer[2] === 0xdf &&
    buffer[3] === 0xa3
  ) {
    return "webm";
  }

  // ISO BMFF (MP4 / MOV): bytes 4..8 === 'ftyp'
  if (buffer.subarray(4, 8).toString("ascii") === "ftyp") {
    const brand = buffer.subarray(8, 12).toString("ascii").toLowerCase().trim();
    if (brand === "qt") return "mov";
    if (
      brand.startsWith("isom") ||
      brand.startsWith("iso") ||
      brand.startsWith("mp4") ||
      brand.startsWith("m4v") ||
      brand.startsWith("avc1") ||
      brand.startsWith("msnv") ||
      brand.startsWith("dash") ||
      brand.startsWith("3gp")
    ) {
      return "mp4";
    }
  }

  return null;
};

const isValidVideoBuffer = (buffer) => Boolean(detectVideoFormatFromBuffer(buffer));

/**
 * Reads only the first `length` bytes of a file on disk so large media files
 * can be magic-byte validated without loading the entire file into RAM.
 */
const readFileHeaderBytes = (filePath, length = 32) => {
  if (!filePath || typeof filePath !== "string") return null;
  let fd;
  try {
    fd = fs.openSync(filePath, "r");
    const buffer = Buffer.alloc(length);
    const bytesRead = fs.readSync(fd, buffer, 0, length, 0);
    return bytesRead > 0 ? buffer.subarray(0, bytesRead) : null;
  } catch {
    return null;
  } finally {
    if (fd !== undefined) {
      try {
        fs.closeSync(fd);
      } catch {
        // Ignore close errors on temp file descriptors
      }
    }
  }
};

const isValidImageFile = (filePath) => {
  const header = readFileHeaderBytes(filePath, 32);
  return header ? isValidImageBuffer(header) : false;
};

const isValidVideoFile = (filePath) => {
  const header = readFileHeaderBytes(filePath, 32);
  return header ? isValidVideoBuffer(header) : false;
};

module.exports = {
  ALLOWED_IMAGE_EXTENSIONS,
  ALLOWED_VIDEO_EXTENSIONS,
  detectImageFormatFromBuffer,
  isValidImageBuffer,
  isValidImageFile,
  detectVideoFormatFromBuffer,
  isValidVideoBuffer,
  isValidVideoFile,
};
