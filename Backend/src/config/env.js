const REQUIRED_VARS = ["MONGODB_URI", "JWT_ACCESS_SECRET"];
const OPTIONAL_FEATURE_VARS = [
  "CLOUDINARY_CLOUD_NAME",
  "CLOUDINARY_API_KEY",
  "CLOUDINARY_API_SECRET",
  "GEMINI_API_KEY",
  "CLIENT_URL",
];

/**
 * Validates backend environment variables without printing any secret values.
 * Fails fast on missing required configuration in all environments.
 */
const validateEnv = ({ exitOnError = true } = {}) => {
  const missing = [];
  const warnings = [];

  for (const key of REQUIRED_VARS) {
    const val = process.env[key];
    if (typeof val !== "string" || !val.trim()) {
      missing.push(key);
    }
  }

  if (
    process.env.JWT_ACCESS_SECRET &&
    process.env.JWT_ACCESS_SECRET.trim().length < 16
  ) {
    warnings.push("JWT_ACCESS_SECRET is shorter than 16 characters; use a strong random secret in production.");
  }

  if (
    process.env.NODE_ENV === "production" &&
    (!process.env.CLIENT_URL || process.env.CLIENT_URL.includes("localhost"))
  ) {
    warnings.push("CLIENT_URL should be set to your HTTPS production frontend origin(s).");
  }

  for (const key of OPTIONAL_FEATURE_VARS) {
    if (!process.env[key] || !process.env[key].trim()) {
      warnings.push(`Optional variable ${key} is not set (related feature may be limited).`);
    }
  }

  const valid = missing.length === 0;
  if (!valid) {
    const msg = `Missing required environment variables: ${missing.join(", ")}`;
    if (exitOnError) {
      console.error(`[ENV_ERROR] ${msg}`);
      process.exit(1);
    }
    return { valid: false, missing, warnings };
  }

  return { valid: true, missing: [], warnings };
};

module.exports = {
  REQUIRED_VARS,
  OPTIONAL_FEATURE_VARS,
  validateEnv,
};
