const mongoose = require("mongoose");
const UserActivity = require("../models/UserActivity");
const Property = require("../models/Property");
const { ACTIVITY_TYPES } = require("../models/UserActivity");
const {
  MAX_RECENTLY_VIEWED,
  MAX_SEARCH_HISTORY,
  buildSearchKey,
  logActivityEvent,
  getRecommendationSignals,
} = require("../services/activityService");

const parsePagination = (query, defaultLimit = 20, maxLimit = 50) => {
  const page = Math.max(1, parseInt(query.page || "1", 10) || 1);
  const rawLimit = parseInt(query.limit || String(defaultLimit), 10);
  const limit = Number.isFinite(rawLimit)
    ? Math.min(maxLimit, Math.max(1, rawLimit))
    : defaultLimit;
  return { page, limit };
};

// @desc    Get logged-in buyer's recently viewed approved properties
// @route   GET /api/activity/recently-viewed
// @access  Private - Buyer only
const getRecentlyViewed = async (req, res) => {
  try {
    const { page, limit } = parsePagination(req.query, MAX_RECENTLY_VIEWED, 20);

    const activity = await UserActivity.findOne({ user: req.user._id })
      .populate({
        path: "recentlyViewed.property",
        match: { status: "approved", isRemoved: { $ne: true } },
        select:
          "title propertyType listingType price area areaUnit bedrooms bathrooms furnishing address city state images status",
        populate: {
          path: "owner",
          select: "name profileImage",
        },
      })
      .lean();

    const allItems = (activity?.recentlyViewed || [])
      .filter((entry) => entry.property)
      .map((entry) => ({
        property: entry.property,
        viewedAt: entry.viewedAt,
      }));

    const start = (page - 1) * limit;
    const paged = allItems.slice(start, start + limit);
    const total = allItems.length;

    return res.status(200).json({
      success: true,
      message: "Recently viewed properties fetched successfully",
      recentlyViewed: paged,
      pagination: {
        currentPage: page,
        totalPages: Math.ceil(total / limit),
        totalItems: total,
        limit,
      },
    });
  } catch (error) {
    console.error("Get Recently Viewed Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch recently viewed properties",
    });
  }
};

// @desc    Record a viewed approved property for logged-in buyer
// @route   POST /api/activity/recently-viewed
// @access  Private - Buyer only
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
      isRemoved: { $ne: true },
    })
      .select("_id city propertyType listingType")
      .lean();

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
        events: [],
      });
    }

    // Move revisited property to top with updated viewedAt (max 20)
    const filtered = activity.recentlyViewed.filter(
      (entry) => entry.property.toString() !== property._id.toString()
    );

    activity.recentlyViewed = [
      { property: property._id, viewedAt: new Date() },
      ...filtered,
    ].slice(0, MAX_RECENTLY_VIEWED);

    await activity.save();

    // Time-window deduplicated view event
    const eventResult = await logActivityEvent(req.user._id, {
      activityType: "property_view",
      property: property._id,
      source: "web",
      metadata: {
        city: property.city,
        propertyType: property.propertyType,
        listingType: property.listingType,
      },
    });

    return res.status(200).json({
      success: true,
      message: "Property view recorded",
      count: activity.recentlyViewed.length,
      deduplicated: eventResult.deduplicated,
    });
  } catch (error) {
    console.error("Record Property View Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to record property view",
    });
  }
};

// @desc    Clear logged-in buyer's recently viewed properties
// @route   DELETE /api/activity/recently-viewed
// @access  Private - Buyer only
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
    console.error("Clear Recently Viewed Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to clear recently viewed history",
    });
  }
};

// @desc    Get logged-in buyer's recent search history
// @route   GET /api/activity/search-history
// @access  Private - Buyer only
const getSearchHistory = async (req, res) => {
  try {
    const { page, limit } = parsePagination(req.query, MAX_SEARCH_HISTORY, 20);

    const activity = await UserActivity.findOne({ user: req.user._id })
      .select("searchHistory")
      .lean();

    const allItems = activity?.searchHistory || [];
    const start = (page - 1) * limit;
    const paged = allItems.slice(start, start + limit);

    return res.status(200).json({
      success: true,
      message: "Search history fetched successfully",
      searchHistory: paged,
      pagination: {
        currentPage: page,
        totalPages: Math.ceil(allItems.length / limit),
        totalItems: allItems.length,
        limit,
      },
    });
  } catch (error) {
    console.error("Get Search History Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch search history",
    });
  }
};

// @desc    Record a meaningful search query for logged-in buyer
// @route   POST /api/activity/search-history
// @access  Private - Buyer only
const recordSearch = async (req, res) => {
  try {
    const raw = req.body;
    if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
      return res.status(400).json({
        success: false,
        message: "Invalid search payload",
      });
    }

    const normalizedSource = raw.source === "ai" ? "ai" : "manual";
    const entry = {
      search: String(raw.search || "").trim().slice(0, 100),
      city: String(raw.city || "").trim().slice(0, 100),
      locality: String(raw.locality || "").trim().slice(0, 100),
      propertyType: String(raw.propertyType || "").trim().toLowerCase().slice(0, 40),
      listingType: String(raw.listingType || "").trim().toLowerCase().slice(0, 20),
      furnishing: String(raw.furnishing || "").trim().toLowerCase().slice(0, 30),
      minPrice: String(raw.minPrice ?? "").trim().slice(0, 20),
      maxPrice: String(raw.maxPrice ?? "").trim().slice(0, 20),
      bedrooms: String(raw.bedrooms ?? "").trim().slice(0, 10),
      minArea: String(raw.minArea ?? "").trim().slice(0, 20),
      maxArea: String(raw.maxArea ?? "").trim().slice(0, 20),
      source: normalizedSource,
      searchedAt: new Date(),
    };

    const hasFilter = Object.entries(entry).some(
      ([key, value]) =>
        key !== "searchedAt" && key !== "source" && value !== ""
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
        events: [],
      });
    }

    const newKey = buildSearchKey(entry);
    const prevTop = activity.searchHistory[0];
    const isConsecutiveDup = prevTop && buildSearchKey(prevTop) === newKey;

    if (isConsecutiveDup) {
      activity.searchHistory[0].searchedAt = entry.searchedAt;
      await activity.save();

      return res.status(200).json({
        success: true,
        message: "Search timestamp updated",
        deduplicated: true,
        searchHistory: activity.searchHistory,
      });
    }

    const filtered = activity.searchHistory.filter(
      (item) => buildSearchKey(item) !== newKey
    );

    activity.searchHistory = [entry, ...filtered].slice(0, MAX_SEARCH_HISTORY);
    await activity.save();

    await logActivityEvent(req.user._id, {
      activityType: "search",
      source: normalizedSource,
      metadata: {
        city: entry.city,
        propertyType: entry.propertyType,
        listingType: entry.listingType,
      },
    });

    return res.status(200).json({
      success: true,
      message: "Search recorded",
      deduplicated: false,
      searchHistory: activity.searchHistory,
    });
  } catch (error) {
    console.error("Record Search Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to record search history",
    });
  }
};

// @desc    Clear logged-in buyer's search history
// @route   DELETE /api/activity/search-history
// @access  Private - Buyer only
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
    console.error("Clear Search History Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to clear search history",
    });
  }
};

// @desc    Get paginated activity events for logged-in buyer
// @route   GET /api/activity/events
// @access  Private - Buyer only
const getActivityEvents = async (req, res) => {
  try {
    const { type } = req.query;
    const { page, limit } = parsePagination(req.query, 20, 50);

    if (type !== undefined && type !== "" && !ACTIVITY_TYPES.includes(type)) {
      return res.status(400).json({
        success: false,
        message: "Invalid activity type filter",
      });
    }

    const activity = await UserActivity.findOne({ user: req.user._id })
      .select("events")
      .populate({
        path: "events.property",
        match: { status: "approved", isRemoved: { $ne: true } },
        select: "title city state price listingType propertyType images status",
      })
      .lean();

    let events = activity?.events || [];
    if (type) {
      events = events.filter((ev) => ev.activityType === type);
    }

    const total = events.length;
    const start = (page - 1) * limit;
    const paged = events.slice(start, start + limit).map((ev) => ({
      _id: ev._id,
      activityType: ev.activityType,
      source: ev.source,
      property: ev.property || null,
      metadata: ev.metadata || {},
      createdAt: ev.createdAt,
    }));

    return res.status(200).json({
      success: true,
      message: "Activity events fetched successfully",
      events: paged,
      pagination: {
        currentPage: page,
        totalPages: Math.ceil(total / limit),
        totalItems: total,
        limit,
      },
    });
  } catch (error) {
    console.error("Get Activity Events Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch activity events",
    });
  }
};

// @desc    Clear logged-in buyer's activity event log (never touches favorites/inquiries)
// @route   DELETE /api/activity/events
// @access  Private - Buyer only
const clearActivityEvents = async (req, res) => {
  try {
    await UserActivity.findOneAndUpdate(
      { user: req.user._id },
      { $set: { events: [] } }
    );

    return res.status(200).json({
      success: true,
      message: "Activity event log cleared",
    });
  } catch (error) {
    console.error("Clear Activity Events Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to clear activity event log",
    });
  }
};

// @desc    Clear all general activity history (never deletes favorites or inquiries)
// @route   DELETE /api/activity
// @access  Private - Buyer only
const clearAllActivity = async (req, res) => {
  try {
    await UserActivity.findOneAndUpdate(
      { user: req.user._id },
      { $set: { recentlyViewed: [], searchHistory: [], events: [] } }
    );

    return res.status(200).json({
      success: true,
      message: "All activity history cleared",
    });
  } catch (error) {
    console.error("Clear All Activity Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to clear activity history",
    });
  }
};

// @desc    Get aggregated buyer recommendation signals (for Phase 7.3)
// @route   GET /api/activity/signals
// @access  Private - Buyer only
const getActivitySignals = async (req, res) => {
  try {
    const signals = await getRecommendationSignals(req.user._id);

    return res.status(200).json({
      success: true,
      message: "Recommendation signals fetched successfully",
      signals,
    });
  } catch (error) {
    console.error("Get Activity Signals Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch recommendation signals",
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
  getActivityEvents,
  clearActivityEvents,
  clearAllActivity,
  getActivitySignals,
};
