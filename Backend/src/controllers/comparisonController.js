const mongoose = require("mongoose");
const Property = require("../models/Property");
const Comparison = require("../models/Comparison");
const { MAX_COMPARE_PROPERTIES } = require("../models/Comparison");
const { computeSmartComparison } = require("../services/comparisonService");

const PUBLIC_COMPARE_SELECT =
  "title propertyType listingType price area areaUnit bedrooms bathrooms balconies furnishing amenities address city state pincode country location images owner status createdAt";

const validatePropertyIdList = (rawIds) => {
  if (!Array.isArray(rawIds)) {
    return { error: "propertyIds must be an array of property IDs" };
  }
  if (rawIds.length < 1) {
    return { error: "Select at least 1 property to compare" };
  }
  if (rawIds.length > MAX_COMPARE_PROPERTIES) {
    return {
      error: `You can compare a maximum of ${MAX_COMPARE_PROPERTIES} properties at once`,
    };
  }

  const seen = new Set();
  const validIds = [];
  for (const raw of rawIds) {
    if (typeof raw !== "string" || !mongoose.isValidObjectId(raw)) {
      return { error: "All propertyIds must be valid MongoDB ObjectIds" };
    }
    if (seen.has(raw)) {
      return { error: "Duplicate property IDs are not allowed in a comparison" };
    }
    seen.add(raw);
    validIds.push(raw);
  }

  return { ids: validIds };
};

// Preserve the exact requested ordering of approved properties
const hydrateApprovedProperties = async (ids) => {
  const docs = await Property.find({
    _id: { $in: ids },
    status: "approved",
    isRemoved: { $ne: true },
  })
    .select(PUBLIC_COMPARE_SELECT)
    .populate("owner", "name profileImage")
    .lean();

  const map = new Map(docs.map((d) => [String(d._id), d]));
  const ordered = [];
  const unavailableIds = [];

  for (const id of ids) {
    const found = map.get(String(id));
    if (found) ordered.push(found);
    else unavailableIds.push(String(id));
  }

  return { properties: ordered, unavailableIds };
};

// @desc    Preview side-by-side smart comparison for 1..4 approved properties
// @route   POST /api/comparisons/preview
// @access  Public (approved properties only)
const previewComparison = async (req, res) => {
  try {
    const { propertyIds } = req.body || {};
    const check = validatePropertyIdList(propertyIds);
    if (check.error) {
      return res.status(400).json({ success: false, message: check.error });
    }

    const { properties, unavailableIds } = await hydrateApprovedProperties(
      check.ids
    );

    if (properties.length === 0) {
      return res.status(404).json({
        success: false,
        message: "None of the selected properties are available for comparison",
        unavailableIds,
      });
    }

    const smart = computeSmartComparison(properties);

    return res.status(200).json({
      success: true,
      message: "Comparison generated successfully",
      properties,
      unavailableIds,
      ...smart,
    });
  } catch (error) {
    console.error("Preview Comparison Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to generate property comparison",
    });
  }
};

// @desc    Save a comparison list for the authenticated user
// @route   POST /api/comparisons
// @access  Private
const saveComparison = async (req, res) => {
  try {
    const { title, propertyIds } = req.body || {};

    if (typeof title !== "string" || title.trim().length < 2 || title.trim().length > 80) {
      return res.status(400).json({
        success: false,
        message: "Comparison title must be between 2 and 80 characters",
      });
    }

    const check = validatePropertyIdList(propertyIds);
    if (check.error) {
      return res.status(400).json({ success: false, message: check.error });
    }

    const { properties, unavailableIds } = await hydrateApprovedProperties(
      check.ids
    );

    if (unavailableIds.length > 0) {
      return res.status(400).json({
        success: false,
        message: "One or more selected properties do not exist or are not approved",
        unavailableIds,
      });
    }

    // Derive owner strictly from req.user._id — ignore any body.userId
    const saved = await Comparison.create({
      user: req.user._id,
      title: title.trim(),
      properties: properties.map((p) => p._id),
    });

    return res.status(201).json({
      success: true,
      message: "Comparison saved successfully",
      comparison: {
        _id: saved._id,
        title: saved.title,
        properties: saved.properties,
        createdAt: saved.createdAt,
        updatedAt: saved.updatedAt,
      },
    });
  } catch (error) {
    console.error("Save Comparison Error:", error.message);

    if (error.name === "ValidationError" || error.name === "CastError") {
      return res.status(400).json({
        success: false,
        message: error.message || "Invalid comparison data",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Failed to save comparison",
    });
  }
};

// @desc    Get authenticated user's saved comparisons (paginated)
// @route   GET /api/comparisons
// @access  Private
const getMyComparisons = async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page || "1", 10) || 1);
    const limit = Math.min(20, Math.max(1, parseInt(req.query.limit || "10", 10) || 10));
    const skip = (page - 1) * limit;

    const [docs, total] = await Promise.all([
      Comparison.find({ user: req.user._id })
        .sort({ updatedAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate({
          path: "properties",
          match: { status: "approved", isRemoved: { $ne: true } },
          select: "title price listingType propertyType city images status",
        })
        .lean(),
      Comparison.countDocuments({ user: req.user._id }),
    ]);

    const comparisons = docs.map((doc) => ({
      _id: doc._id,
      title: doc.title,
      properties: (doc.properties || []).filter(Boolean),
      unavailableCount:
        (doc.properties || []).length -
        (doc.properties || []).filter(Boolean).length,
      createdAt: doc.createdAt,
      updatedAt: doc.updatedAt,
    }));

    return res.status(200).json({
      success: true,
      message: "Saved comparisons fetched successfully",
      comparisons,
      pagination: {
        currentPage: page,
        totalPages: Math.ceil(total / limit),
        totalItems: total,
        limit,
      },
    });
  } catch (error) {
    console.error("Get Saved Comparisons Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch saved comparisons",
    });
  }
};

// @desc    Get one saved comparison (owner only)
// @route   GET /api/comparisons/:id
// @access  Private
const getSavedComparisonById = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid comparison ID",
      });
    }

    const doc = await Comparison.findById(id).lean();
    if (!doc) {
      return res.status(404).json({
        success: false,
        message: "Saved comparison not found",
      });
    }

    if (String(doc.user) !== String(req.user._id)) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to access this comparison",
      });
    }

    const { properties, unavailableIds } = await hydrateApprovedProperties(
      doc.properties.map((pid) => String(pid))
    );

    const smart = computeSmartComparison(properties);

    return res.status(200).json({
      success: true,
      message: "Comparison fetched successfully",
      comparison: {
        _id: doc._id,
        title: doc.title,
        createdAt: doc.createdAt,
        updatedAt: doc.updatedAt,
      },
      properties,
      unavailableIds,
      ...smart,
    });
  } catch (error) {
    console.error("Get Comparison By ID Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch saved comparison",
    });
  }
};

// @desc    Update saved comparison title or property list (owner only)
// @route   PATCH /api/comparisons/:id
// @access  Private
const updateComparison = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid comparison ID",
      });
    }

    const doc = await Comparison.findById(id);
    if (!doc) {
      return res.status(404).json({
        success: false,
        message: "Saved comparison not found",
      });
    }

    if (String(doc.user) !== String(req.user._id)) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to update this comparison",
      });
    }

    const { title, propertyIds } = req.body || {};

    if (title !== undefined) {
      if (typeof title !== "string" || title.trim().length < 2 || title.trim().length > 80) {
        return res.status(400).json({
          success: false,
          message: "Comparison title must be between 2 and 80 characters",
        });
      }
      doc.title = title.trim();
    }

    if (propertyIds !== undefined) {
      const check = validatePropertyIdList(propertyIds);
      if (check.error) {
        return res.status(400).json({ success: false, message: check.error });
      }
      const { properties, unavailableIds } = await hydrateApprovedProperties(
        check.ids
      );
      if (unavailableIds.length > 0) {
        return res.status(400).json({
          success: false,
          message: "One or more selected properties are not available",
          unavailableIds,
        });
      }
      doc.properties = properties.map((p) => p._id);
    }

    await doc.save();

    return res.status(200).json({
      success: true,
      message: "Comparison updated successfully",
      comparison: {
        _id: doc._id,
        title: doc.title,
        properties: doc.properties,
        createdAt: doc.createdAt,
        updatedAt: doc.updatedAt,
      },
    });
  } catch (error) {
    console.error("Update Comparison Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to update comparison",
    });
  }
};

// @desc    Delete a saved comparison (owner only)
// @route   DELETE /api/comparisons/:id
// @access  Private
const deleteComparison = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid comparison ID",
      });
    }

    const doc = await Comparison.findById(id).select("_id user").lean();
    if (!doc) {
      return res.status(404).json({
        success: false,
        message: "Saved comparison not found",
      });
    }

    if (String(doc.user) !== String(req.user._id)) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to delete this comparison",
      });
    }

    await Comparison.findOneAndDelete({ _id: id, user: req.user._id });

    return res.status(200).json({
      success: true,
      message: "Saved comparison deleted successfully",
      id,
    });
  } catch (error) {
    console.error("Delete Comparison Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to delete saved comparison",
    });
  }
};

module.exports = {
  previewComparison,
  saveComparison,
  getMyComparisons,
  getSavedComparisonById,
  updateComparison,
  deleteComparison,
};
