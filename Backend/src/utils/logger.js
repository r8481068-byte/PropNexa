const crypto = require("node:crypto");

const REDACTED_KEYS = new Set([
  "password",
  "token",
  "accesstoken",
  "refreshtoken",
  "authorization",
  "cookie",
  "secret",
  "apikey",
  "jwt_access_secret",
  "gemini_api_key",
  "cloudinary_api_secret",
  "mongodb_uri",
]);

const redactObject = (obj, depth = 0) => {
  if (!obj || typeof obj !== "object" || depth > 4) return obj;
  if (Array.isArray(obj)) return obj.map((v) => redactObject(v, depth + 1));
  const out = {};
  for (const [k, v] of Object.entries(obj)) {
    if (REDACTED_KEYS.has(k.toLowerCase())) {
      out[k] = "[REDACTED]";
    } else if (typeof v === "object" && v !== null) {
      out[k] = redactObject(v, depth + 1);
    } else {
      out[k] = v;
    }
  }
  return out;
};

const emit = (level, message, meta = {}) => {
  const entry = {
    timestamp: new Date().toISOString(),
    level,
    message,
    ...redactObject(meta),
  };

  const line =
    process.env.NODE_ENV === "production"
      ? JSON.stringify(entry)
      : `[${entry.timestamp}] ${level.toUpperCase()} ${message} ${
          Object.keys(meta).length ? JSON.stringify(redactObject(meta)) : ""
        }`.trim();

  if (level === "error") console.error(line);
  else if (level === "warn") console.warn(line);
  else console.log(line);
};

// Optional external error-monitoring hook (no paid SDK coupled yet)
let errorReporterHook = null;
const registerErrorReporter = (fn) => {
  if (typeof fn === "function") errorReporterHook = fn;
};

const captureException = (error, context = {}) => {
  emit("error", error?.message || "Unhandled exception", {
    errorName: error?.name || "Error",
    ...context,
  });
  if (errorReporterHook) {
    try {
      errorReporterHook(error, redactObject(context));
    } catch {
      // Never allow monitoring hook to crash request handling
    }
  }
};

const generateRequestId = () => crypto.randomUUID();

const logger = {
  info: (msg, meta) => emit("info", msg, meta),
  warn: (msg, meta) => emit("warn", msg, meta),
  error: (msg, meta) => emit("error", msg, meta),
  captureException,
  registerErrorReporter,
  generateRequestId,
  redactObject,
};

module.exports = logger;
