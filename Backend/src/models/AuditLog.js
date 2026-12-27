const mongoose = require("mongoose");

const AUDIT_ACTIONS = [
  "admin_login",
  "user_blocked",
  "user_unblocked",
  "property_approved",
  "property_rejected",
  "property_removed",
  "inquiry_admin_updated",
  "report_under_review",
  "report_resolved",
  "report_rejected",
];

const AUDIT_TARGET_TYPES = ["user", "property", "inquiry", "report", "auth"];

const auditLogSchema = new mongoose.Schema(
  {
    admin: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    action: {
      type: String,
      enum: AUDIT_ACTIONS,
      required: true,
    },
    targetType: {
      type: String,
      enum: AUDIT_TARGET_TYPES,
      required: true,
    },
    targetId: {
      type: mongoose.Schema.Types.ObjectId,
      default: null,
    },
    reason: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
    },
    // Safe non-sensitive metadata only (no passwords, tokens, API keys, or secrets)
    metadata: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    createdAt: {
      type: Date,
      default: Date.now,
      immutable: true,
    },
  },
  {
    versionKey: false,
  }
);

auditLogSchema.index({ createdAt: -1 });
auditLogSchema.index({ action: 1, createdAt: -1 });
auditLogSchema.index({ targetType: 1, targetId: 1 });
auditLogSchema.index({ admin: 1, createdAt: -1 });

const AuditLog = mongoose.model("AuditLog", auditLogSchema);

module.exports = AuditLog;
module.exports.AUDIT_ACTIONS = AUDIT_ACTIONS;
module.exports.AUDIT_TARGET_TYPES = AUDIT_TARGET_TYPES;
