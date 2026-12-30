const mongoose = require("mongoose");
const Property = require("../models/Property");
const RecommendationFeedback = require("../models/RecommendationFeedback");
const {
  FEEDBACK_TYPES,
  RECOMMENDATION_TYPES,
} = require("../models/RecommendationFeedback");
const {
  getPersonalizedRecommendations,
  getSimilarProperties,
  getTrendingProperties,
  TRENDING_WINDOWS_MS,
} = require("../services/recommendationService");
const {
  publicCache,
  buildCanonicalCacheKey,
} = require("../utils/memoryCache");

// @desc    Get personalized property recommendations for logged-in buyer (Phase 7.3 / 7.4)
// @route   GET /api/recommendations/for-you
// @access  Private - Buyer only
const getForYou = async (req, res) => {
  try {
    const { page, limit, listingType, city, propertyType } = req.query;

    const result = await getPersonalizedRecommendations(req.user._id, {
      page: parseInt(page || "1", 10) || 1,
      limit: parseInt(limit || "6", 10) || 6,
      listingType: typeof listingType === "string" ? listingType : "",
      city: typeof city === "string" ? city : "",
      propertyType: typeof propertyType === "string" ? propertyType : "",
    });

    return res.status(200).json({
      success: true,
      message: "Recommendations fetched successfully",
      ...result,
    });
  } catch (error) {
    console.error("Get For-You Recommendations Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch personalized recommendations",
    });
  }
};

// @desc    Get similar approved properties for a source property (Phase 7.5)
// @route   GET /api/recommendations/similar/:propertyId
// @access  Public (approved properties only)
const getSimilar = async (req, res) => {
  try {
    const { propertyId } = req.params;
    const { page, limit } = req.query;

    if (!mongoose.isValidObjectId(propertyId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid property ID",
      });
    }

    const result = await getSimilarProperties(propertyId, {
      page: parseInt(page || "1", 10) || 1,
      limit: parseInt(limit || "6", 10) || 6,
    });

    if (!result) {
      return res.status(404).json({
        success: false,
        message: "Approved property not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Similar properties fetched successfully",
      ...result,
    });
  } catch (error) {
    console.error("Get Similar Properties Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch similar properties",
    });
  }
};

// @desc    Get trending & popular approved properties (Phase 7.6)
// @route   GET /api/recommendations/trending
// @access  Public (approved properties only; no private buyer data exposed)
const getTrending = async (req, res) => {
  try {
    const { window, city, propertyType, listingType, page, limit } = req.query;

    if (
      window !== undefined &&
      window !== "" &&
      !Object.prototype.hasOwnProperty.call(TRENDING_WINDOWS_MS, window)
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid window parameter. Use 7d, 30d, or all.",
      });
    }

    const parsedPage = parseInt(page || "1", 10) || 1;
    const parsedLimit = parseInt(limit || "6", 10) || 6;
    const cacheKey = buildCanonicalCacheKey("recommendations:trending", {
      window: window || "30d",
      city: typeof city === "string" ? city : "",
      propertyType: typeof propertyType === "string" ? propertyType : "",
      listingType: typeof listingType === "string" ? listingType : "",
      page: parsedPage,
      limit: parsedLimit,
    });

    const { value: payload, cacheStatus } = await publicCache.getOrLoad(
      cacheKey,
      async () => {
        const result = await getTrendingProperties({
          window: window || "30d",
          city: typeof city === "string" ? city : "",
          propertyType: typeof propertyType === "string" ? propertyType : "",
          listingType: typeof listingType === "string" ? listingType : "",
          page: parsedPage,
          limit: parsedLimit,
        });
        return {
          success: true,
          message: "Trending properties fetched successfully",
          ...result,
        };
      },
      60_000
    );

    res.setHeader("X-Cache", cacheStatus);
    return res.status(200).json(payload);
  } catch (error) {
    console.error("Get Trending Properties Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch trending properties",
    });
  }
};

// @desc    Get logged-in buyer's recommendation feedback records (Phase 7.7)
// @route   GET /api/recommendations/feedback
// @access  Private - Buyer only
const getMyFeedback = async (req, res) => {
  try {
    const feedback = await RecommendationFeedback.find({ user: req.user._id })
      .sort({ updatedAt: -1 })
      .select("property recommendationType feedbackType createdAt updatedAt")
      .lean();

    return res.status(200).json({
      success: true,
      message: "Feedback fetched successfully",
      feedback,
    });
  } catch (error) {
    console.error("Get Feedback Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch recommendation feedback",
    });
  }
};

// @desc    Submit or upsert recommendation feedback (Phase 7.7)
// @route   POST /api/recommendations/feedback
// @access  Private - Buyer only
const submitFeedback = async (req, res) => {
  try {
    const {
      propertyId,
      feedbackType,
      recommendationType = "personalized",
    } = req.body || {};

    if (!propertyId || !mongoose.isValidObjectId(propertyId)) {
      return res.status(400).json({
        success: false,
        message: "Valid propertyId is required",
      });
    }

    if (!FEEDBACK_TYPES.includes(feedbackType)) {
      return res.status(400).json({
        success: false,
        message: `feedbackType must be one of: ${FEEDBACK_TYPES.join(", ")}`,
      });
    }

    if (!RECOMMENDATION_TYPES.includes(recommendationType)) {
      return res.status(400).json({
        success: false,
        message: `recommendationType must be one of: ${RECOMMENDATION_TYPES.join(", ")}`,
      });
    }

    const property = await Property.findOne({
      _id: propertyId,
      status: "approved",
      isRemoved: { $ne: true },
    })
      .select("_id")
      .lean();

    if (!property) {
      return res.status(404).json({
        success: false,
        message: "Approved property not found",
      });
    }

    // Derive user strictly from req.user._id — upsert prevents duplicates cleanly
    const doc = await RecommendationFeedback.findOneAndUpdate(
      {
        user: req.user._id,
        property: property._id,
        recommendationType,
      },
      {
        $set: { feedbackType },
      },
      {
        upsert: true,
        returnDocument: "after",
        runValidators: true,
      }
    )
      .select("property recommendationType feedbackType createdAt updatedAt")
      .lean();

    return res.status(200).json({
      success: true,
      message: "Feedback saved successfully",
      feedback: doc,
    });
  } catch (error) {
    console.error("Submit Feedback Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to save recommendation feedback",
    });
  }
};

// @desc    Update existing recommendation feedback for a property (Phase 7.7)
// @route   PATCH /api/recommendations/feedback/:propertyId
// @access  Private - Buyer only
const updateFeedback = async (req, res) => {
  try {
    const { propertyId } = req.params;
    const { feedbackType, recommendationType = "personalized" } =
      req.body || {};

    if (!mongoose.isValidObjectId(propertyId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid propertyId",
      });
    }

    if (!FEEDBACK_TYPES.includes(feedbackType)) {
      return res.status(400).json({
        success: false,
        message: `feedbackType must be one of: ${FEEDBACK_TYPES.join(", ")}`,
      });
    }

    if (!RECOMMENDATION_TYPES.includes(recommendationType)) {
      return res.status(400).json({
        success: false,
        message: `recommendationType must be one of: ${RECOMMENDATION_TYPES.join(", ")}`,
      });
    }

    const updated = await RecommendationFeedback.findOneAndUpdate(
      {
        user: req.user._id,
        property: propertyId,
        recommendationType,
      },
      { $set: { feedbackType } },
      { returnDocument: "after", runValidators: true }
    )
      .select("property recommendationType feedbackType createdAt updatedAt")
      .lean();

    if (!updated) {
      return res.status(404).json({
        success: false,
        message: "Feedback record not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Feedback updated successfully",
      feedback: updated,
    });
  } catch (error) {
    console.error("Update Feedback Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to update feedback",
    });
  }
};

// @desc    Remove recommendation feedback for a property (Phase 7.7)
// @route   DELETE /api/recommendations/feedback/:propertyId
// @access  Private - Buyer only
const removeFeedback = async (req, res) => {
  try {
    const { propertyId } = req.params;
    const recommendationType = req.query.recommendationType || "personalized";

    if (!mongoose.isValidObjectId(propertyId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid propertyId",
      });
    }

    if (!RECOMMENDATION_TYPES.includes(recommendationType)) {
      return res.status(400).json({
        success: false,
        message: "Invalid recommendationType",
      });
    }

    const deleted = await RecommendationFeedback.findOneAndDelete({
      user: req.user._id,
      property: propertyId,
      recommendationType,
    });

    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: "Feedback record not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Feedback removed successfully",
      propertyId,
    });
  } catch (error) {
    console.error("Remove Feedback Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to remove feedback",
    });
  }
};

module.exports = {
  getForYou,
  getSimilar,
  getTrending,
  getMyFeedback,
  submitFeedback,
  updateFeedback,
  removeFeedback,
};
