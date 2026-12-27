const BLOCKED_KEYS = new Set(["__proto__", "constructor", "prototype"]);

const containsUnsafeKey = (value, depth = 0) => {
  if (!value || typeof value !== "object" || depth > 8) return false;

  if (Array.isArray(value)) {
    for (const item of value) {
      if (containsUnsafeKey(item, depth + 1)) return true;
    }
    return false;
  }

  for (const key of Object.keys(value)) {
    if (
      key.startsWith("$") ||
      key.includes(".") ||
      BLOCKED_KEYS.has(key)
    ) {
      return true;
    }
    if (containsUnsafeKey(value[key], depth + 1)) return true;
  }
  return false;
};

/**
 * Rejects MongoDB operator keys ($) and prototype-pollution keys safely
 * without modifying legitimate user text (descriptions, messages, titles).
 */
const rejectUnsafeKeys = (req, res, next) => {
  if (containsUnsafeKey(req.body)) {
    return res.status(400).json({
      success: false,
      message: "Invalid field name detected in request payload",
    });
  }
  return next();
};

module.exports = rejectUnsafeKeys;
