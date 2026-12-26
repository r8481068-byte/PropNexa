const mongoose = require("mongoose");
const UserActivity = require("../models/UserActivity");
const Property = require("../models/Property");

const MAX_RECENTLY_VIEWED = 10;
const MAX_SEARCH_HISTORY = 10;

// Build a normalized comparison key for deduplicating search history entries
const buildSearchKey = (entry) =>
  [
    entry.search,
    entry.city,
    entry.propertyType,
    entry.listingType,
    entry.minPrice,
    entry.maxPrice,
    entry.bedrooms,
    entry.minArea,
    entry.maxArea,
  ]
    .map((v) => String(v || "").trim().toLowerCase())
    .join("|");

// @desc    Get logged-in user's recently viewed approved properties
// @route   GET /api/activity/recently-viewed
// @access  Private
const getRecentlyViewed = async (req, res) => {
  try {
    const activity = await UserActivity.findOne({ user: req.user._id })
      .populate({
        path: "recentlyViewed.property",
        match: { status: "approved" },
        populate: {
          path: "owner",
          select: "name profileImage",
        },
      })
      .lean();

    const items = (activity?.recentlyViewed || [])
      .filter((entry) => entry.property)
      .map((entry) => ({
        property: entry.property,
        viewedAt: entry.viewedAt,
      }));

    return res.status(200).json({
      success: true,
      message: "Recently viewed properties fetched successfully",
      recentlyViewed: items,
    });
  } catch (error) {
    console.error("Get Recently Viewed Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch recently viewed properties",
    });
  }
};

// @desc    Record a viewed approved property for logged-in user
// @route   POST /api/activity/recently-viewed
// @access  Private
const recordPropertyView = async (req, res) => {
  try {
    const { propertyId } = req.body || {};

    if (!propertyId || !mongoose.isValidObjectId(propertyId)) {
      return res.status(400).json({
        success: false,
        message: "Valid property ID is required",
      });
    }

    const property = await Property.findOne({
      _id: propertyId,
      status: "approved",
    }).select("_id");

    if (!property) {
      return res.status(404).json({
        success: false,
        message: "Approved property not found",
      });
    }

    let activity = await UserActivity.findOne({ user: req.user._id });

    if (!activity) {
      activity = new UserActivity({
        user: req.user._id,
        recentlyViewed: [],
        searchHistory: [],
      });
    }

    // Remove older entry for same property, prepend newest, and enforce cap
    const filtered = activity.recentlyViewed.filter(
      (entry) => entry.property.toString() !== property._id.toString()
    );

    activity.recentlyViewed = [
      { property: property._id, viewedAt: new Date() },
      ...filtered,
    ].slice(0, MAX_RECENTLY_VIEWED);

    await activity.save();

    return res.status(200).json({
      success: true,
      message: "Property view recorded",
      count: activity.recentlyViewed.length,
    });
  } catch (error) {
    console.error("Record Property View Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to record property view",
    });
  }
};

// @desc    Clear logged-in user's recently viewed properties
// @route   DELETE /api/activity/recently-viewed
// @access  Private
const clearRecentlyViewed = async (req, res) => {
  try {
    await UserActivity.findOneAndUpdate(
      { user: req.user._id },
      { $set: { recentlyViewed: [] } }
    );

    return res.status(200).json({
      success: true,
      message: "Recently viewed history cleared",
    });
  } catch (error) {
    console.error("Clear Recently Viewed Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to clear recently viewed history",
    });
  }
};

// @desc    Get logged-in user's recent search history
// @route   GET /api/activity/search-history
// @access  Private
const getSearchHistory = async (req, res) => {
  try {
    const activity = await UserActivity.findOne({ user: req.user._id })
      .select("searchHistory")
      .lean();

    return res.status(200).json({
      success: true,
      message: "Search history fetched successfully",
      searchHistory: activity?.searchHistory || [],
    });
  } catch (error) {
    console.error("Get Search History Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch search history",
    });
  }
};

// @desc    Record a search query for logged-in user
// @route   POST /api/activity/search-history
// @access  Private
const recordSearch = async (req, res) => {
  try {
    const raw = req.body || {};
    const entry = {
      search: String(raw.search || "").trim().slice(0, 100),
      city: String(raw.city || "").trim().slice(0, 100),
      propertyType: String(raw.propertyType || "").trim().slice(0, 40),
      listingType: String(raw.listingType || "").trim().slice(0, 20),
      minPrice: String(raw.minPrice ?? "").trim().slice(0, 20),
      maxPrice: String(raw.maxPrice ?? "").trim().slice(0, 20),
      bedrooms: String(raw.bedrooms ?? "").trim().slice(0, 10),
      minArea: String(raw.minArea ?? "").trim().slice(0, 20),
      maxArea: String(raw.maxArea ?? "").trim().slice(0, 20),
      searchedAt: new Date(),
    };

    const hasFilter = Object.entries(entry).some(
      ([key, value]) => key !== "searchedAt" && value !== ""
    );

    if (!hasFilter) {
      return res.status(400).json({
        success: false,
        message: "At least one search or filter criterion is required",
      });
    }

    let activity = await UserActivity.findOne({ user: req.user._id });

    if (!activity) {
      activity = new UserActivity({
        user: req.user._id,
        recentlyViewed: [],
        searchHistory: [],
      });
    }

    const newKey = buildSearchKey(entry);
    const filtered = activity.searchHistory.filter(
      (item) => buildSearchKey(item) !== newKey
    );

    activity.searchHistory = [entry, ...filtered].slice(0, MAX_SEARCH_HISTORY);

    await activity.save();

    return res.status(200).json({
      success: true,
      message: "Search recorded",
      searchHistory: activity.searchHistory,
    });
  } catch (error) {
    console.error("Record Search Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to record search history",
    });
  }
};

// @desc    Clear logged-in user's search history
// @route   DELETE /api/activity/search-history
// @access  Private
const clearSearchHistory = async (req, res) => {
  try {
    await UserActivity.findOneAndUpdate(
      { user: req.user._id },
      { $set: { searchHistory: [] } }
    );

    return res.status(200).json({
      success: true,
      message: "Search history cleared",
    });
  } catch (error) {
    console.error("Clear Search History Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to clear search history",
    });
  }
};

module.exports = {
  getRecentlyViewed,
  recordPropertyView,
  clearRecentlyViewed,
  getSearchHistory,
  recordSearch,
  clearSearchHistory,
};
