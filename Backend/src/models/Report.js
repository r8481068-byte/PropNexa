const mongoose = require("mongoose");

const REPORT_CATEGORIES = [
  "fake_listing",
  "incorrect_info",
  "duplicate",
  "misleading_price",
  "suspicious_owner",
  "fraud",
  "inappropriate_content",
  "other",
];

const REPORT_STATUSES = ["pending", "under_review", "resolved", "rejected"];
const REPORT_TARGET_TYPES = ["property", "user"];

const reportSchema = new mongoose.Schema(
  {
    reporter: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    targetType: {
      type: String,
      enum: REPORT_TARGET_TYPES,
      required: true,
    },
    targetId: {
      type: mongoose.Schema.Types.ObjectId,
      required: true,
    },
    category: {
      type: String,
      enum: REPORT_CATEGORIES,
      required: true,
    },
    description: {
      type: String,
      required: [true, "Report description is required"],
      trim: true,
      minlength: [10, "Description must be at least 10 characters"],
      maxlength: [1000, "Description cannot exceed 1000 characters"],
    },
    status: {
      type: String,
      enum: REPORT_STATUSES,
      default: "pending",
    },
    resolutionReason: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
    },
    reviewedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    reviewedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

reportSchema.index({ status: 1, createdAt: -1 });
reportSchema.index({ reporter: 1, targetType: 1, targetId: 1, status: 1 });
reportSchema.index({ targetType: 1, targetId: 1 });

const Report = mongoose.model("Report", reportSchema);

module.exports = Report;
module.exports.REPORT_CATEGORIES = REPORT_CATEGORIES;
module.exports.REPORT_STATUSES = REPORT_STATUSES;
module.exports.REPORT_TARGET_TYPES = REPORT_TARGET_TYPES;
