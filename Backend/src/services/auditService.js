const AuditLog = require("../models/AuditLog");

const FORBIDDEN_KEY_PATTERN = /password|token|secret|apikey|api_key|authorization|cookie/i;

const sanitizeMetadata = (raw) => {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return {};
  const clean = {};
  for (const [key, value] of Object.entries(raw)) {
    if (FORBIDDEN_KEY_PATTERN.test(key)) continue;
    if (
      typeof value === "string" ||
      typeof value === "number" ||
      typeof value === "boolean" ||
      value === null
    ) {
      clean[key] = typeof value === "string" ? value.slice(0, 200) : value;
    }
  }
  return clean;
};

/**
 * Create an immutable server-side audit log entry without exposing secrets
 * or crashing the main admin action if audit writing encounters a transient error.
 */
const logAdminAction = async ({
  adminId,
  action,
  targetType,
  targetId = null,
  reason = "",
  metadata = {},
}) => {
  try {
    if (!adminId || !action || !targetType) return null;
    return await AuditLog.create({
      admin: adminId,
      action,
      targetType,
      targetId: targetId || null,
      reason: String(reason || "").trim().slice(0, 500),
      metadata: sanitizeMetadata(metadata),
    });
  } catch (error) {
    console.error("[AuditService] Failed to record audit log:", error.message);
    return null;
  }
};

module.exports = {
  logAdminAction,
  sanitizeMetadata,
};
