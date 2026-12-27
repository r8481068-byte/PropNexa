const mongoose = require("mongoose");
const Report = require("../models/Report");
const Property = require("../models/Property");
const User = require("../models/User");
const {
  REPORT_CATEGORIES,
  REPORT_TARGET_TYPES,
} = require("../models/Report");

// @desc    Submit a moderation report for a property or user
// @route   POST /api/reports
// @access  Private (authenticated non-blocked users)
const submitReport = async (req, res) => {
  try {
    const { targetType, targetId, category, description } = req.body || {};

    if (!REPORT_TARGET_TYPES.includes(targetType)) {
      return res.status(400).json({
        success: false,
        message: "targetType must be property or user",
      });
    }

    if (!targetId || !mongoose.isValidObjectId(targetId)) {
      return res.status(400).json({
        success: false,
        message: "Valid targetId is required",
      });
    }

    if (!REPORT_CATEGORIES.includes(category)) {
      return res.status(400).json({
        success: false,
        message: `category must be one of: ${REPORT_CATEGORIES.join(", ")}`,
      });
    }

    if (
      typeof description !== "string" ||
      description.trim().length < 10 ||
      description.trim().length > 1000
    ) {
      return res.status(400).json({
        success: false,
        message: "Description must be between 10 and 1000 characters",
      });
    }

    // Verify target exists
    if (targetType === "property") {
      const prop = await Property.exists({ _id: targetId });
      if (!prop) {
        return res.status(404).json({
          success: false,
          message: "Reported property not found",
        });
      }
    } else {
      if (String(targetId) === String(req.user._id)) {
        return res.status(400).json({
          success: false,
          message: "You cannot report your own account",
        });
      }
      const user = await User.exists({ _id: targetId });
      if (!user) {
        return res.status(404).json({
          success: false,
          message: "Reported user not found",
        });
      }
    }

    // Prevent duplicate active reports from the same reporter for the same target
    const existing = await Report.findOne({
      reporter: req.user._id,
      targetType,
      targetId,
      status: { $in: ["pending", "under_review"] },
    })
      .select("_id")
      .lean();

    if (existing) {
      return res.status(409).json({
        success: false,
        message: "You already have an open report for this item",
      });
    }

    const report = await Report.create({
      reporter: req.user._id,
      targetType,
      targetId,
      category,
      description: description.trim(),
      status: "pending",
    });

    return res.status(201).json({
      success: true,
      message: "Report submitted for admin review",
      report: {
        _id: report._id,
        targetType: report.targetType,
        targetId: report.targetId,
        category: report.category,
        status: report.status,
        createdAt: report.createdAt,
      },
    });
  } catch (error) {
    console.error("Submit Report Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to submit report",
    });
  }
};

module.exports = { submitReport };
