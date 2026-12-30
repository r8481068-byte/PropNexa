const UserActivity = require("../models/UserActivity");
const Favorite = require("../models/Favorite");
const Inquiry = require("../models/Inquiry");
const { ACTIVITY_TYPES, ACTIVITY_SOURCES } = require("../models/UserActivity");

const MAX_RECENTLY_VIEWED = 20;
const MAX_SEARCH_HISTORY = 20;
const MAX_EVENTS = 100;
const VIEW_DEDUP_WINDOW_MS = 30 * 60 * 1000; // 30-minute duplicate view suppression

const buildSearchKey = (entry = {}) =>
  [
    entry.search,
    entry.city,
    entry.locality,
    entry.propertyType,
    entry.listingType,
    entry.furnishing,
    entry.minPrice,
    entry.maxPrice,
    entry.bedrooms,
    entry.minArea,
    entry.maxArea,
    entry.source,
  ]
    .map((v) => String(v || "").trim().toLowerCase())
    .join("|");

const sanitizeMetadata = (raw = {}) => {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) {
    return { city: "", propertyType: "", listingType: "", status: "" };
  }
  return {
    city: String(raw.city || "").trim().slice(0, 100),
    propertyType: String(raw.propertyType || "").trim().slice(0, 40),
    listingType: String(raw.listingType || "").trim().slice(0, 20),
    status: String(raw.status || "").trim().slice(0, 30),
  };
};

/**
 * Safely log a normalized activity event without breaking the primary request flow.
 * Applies duplicate suppression for property views and consecutive favorite toggles.
 */
const logActivityEvent = async (
  userId,
  { activityType, property = null, source = "web", metadata = {} } = {}
) => {
  try {
    if (!userId || !ACTIVITY_TYPES.includes(activityType)) {
      return { logged: false, deduplicated: false };
    }

    const safeSource = ACTIVITY_SOURCES.includes(source) ? source : "web";
    const safeMetadata = sanitizeMetadata(metadata);

    let activity = await UserActivity.findOne({ user: userId });
    if (!activity) {
      activity = new UserActivity({
        user: userId,
        recentlyViewed: [],
        searchHistory: [],
        events: [],
      });
    }

    const propStr = property ? property.toString() : null;
    const now = Date.now();

    // Suppress repeated view events for the same property inside the dedup window
    if (activityType === "property_view" && propStr) {
      const recentSameView = activity.events.find(
        (ev) =>
          ev.activityType === "property_view" &&
          ev.property &&
          ev.property.toString() === propStr &&
          now - new Date(ev.createdAt).getTime() < VIEW_DEDUP_WINDOW_MS
      );
      if (recentSameView) {
        return { logged: false, deduplicated: true };
      }
    }

    // Suppress duplicate consecutive favorite_add / favorite_remove on same property
    if (
      (activityType === "favorite_add" || activityType === "favorite_remove") &&
      propStr
    ) {
      const lastFavEvent = activity.events.find(
        (ev) =>
          (ev.activityType === "favorite_add" ||
            ev.activityType === "favorite_remove") &&
          ev.property &&
          ev.property.toString() === propStr
      );
      if (lastFavEvent && lastFavEvent.activityType === activityType) {
        return { logged: false, deduplicated: true };
      }
    }

    const newEvent = {
      activityType,
      property: property || null,
      source: safeSource,
      metadata: safeMetadata,
      createdAt: new Date(now),
    };

    activity.events = [newEvent, ...(activity.events || [])].slice(
      0,
      MAX_EVENTS
    );
    await activity.save();

    return { logged: true, deduplicated: false };
  } catch (error) {
    console.error("[ActivityService] Non-blocking log failed:", error.message);
    return { logged: false, deduplicated: false };
  }
};

const incrementCount = (map, rawKey) => {
  if (!rawKey || typeof rawKey !== "string") return;
  const trimmed = rawKey.trim();
  if (!trimmed) return;
  const normalized = trimmed.toLowerCase();
  const prev = map.get(normalized);
  if (prev) {
    prev.count += 1;
  } else {
    map.set(normalized, { value: trimmed, count: 1 });
  }
};

const toSortedArray = (map, limit = 10) =>
  [...map.values()]
    .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value))
    .slice(0, limit);

const recordBudgetSample = (buckets, listingType, price) => {
  const num = Number(price);
  if (!Number.isFinite(num) || num <= 0) return;
  const key =
    listingType === "rent" ? "rent" : listingType === "sale" ? "sale" : null;
  if (!key) return;
  buckets[key].push(num);
};

const summarizeBudget = (arr) => {
  if (!arr.length) {
    return { min: null, max: null, avg: null, sampleCount: 0 };
  }
  const min = Math.min(...arr);
  const max = Math.max(...arr);
  const avg = Math.round(arr.reduce((sum, n) => sum + n, 0) / arr.length);
  return { min, max, avg, sampleCount: arr.length };
};

/**
 * Compute structured, privacy-safe recommendation signals for an authenticated buyer
 * (prepared for Phase 7.3 — does NOT rank properties or call Gemini).
 */
const getRecommendationSignals = async (userId) => {
  const [activity, favorites, inquiries] = await Promise.all([
    UserActivity.findOne({ user: userId })
      .populate({
        path: "recentlyViewed.property",
        match: { status: "approved", isRemoved: { $ne: true } },
        select: "propertyType listingType city address price amenities bedrooms furnishing",
      })
      .lean(),
    Favorite.find({ user: userId })
      .populate({
        path: "property",
        match: { status: "approved", isRemoved: { $ne: true } },
        select: "propertyType listingType city address price amenities bedrooms furnishing",
      })
      .lean(),
    Inquiry.find({ buyer: userId })
      .populate({
        path: "property",
        match: { status: "approved", isRemoved: { $ne: true } },
        select: "propertyType listingType city address price amenities bedrooms furnishing",
      })
      .lean(),
  ]);

  const propertyTypes = new Map();
  const cities = new Map();
  const localities = new Map();
  const amenities = new Map();
  const listingTypes = { sale: 0, rent: 0 };
  const budgetBuckets = { sale: [], rent: [] };

  const ingestProperty = (prop) => {
    if (!prop) return;
    incrementCount(propertyTypes, prop.propertyType);
    incrementCount(cities, prop.city);
    incrementCount(localities, prop.address);
    if (prop.listingType === "sale" || prop.listingType === "rent") {
      listingTypes[prop.listingType] += 1;
      recordBudgetSample(budgetBuckets, prop.listingType, prop.price);
    }
    if (Array.isArray(prop.amenities)) {
      prop.amenities.forEach((a) => incrementCount(amenities, a));
    }
  };

  const validViewed = (activity?.recentlyViewed || []).filter((e) => e.property);
  const validFavorites = favorites.filter((f) => f.property);
  const validInquiries = inquiries.filter((i) => i.property);
  const searches = activity?.searchHistory || [];

  validViewed.forEach((e) => ingestProperty(e.property));
  validFavorites.forEach((f) => ingestProperty(f.property));
  validInquiries.forEach((i) => ingestProperty(i.property));

  searches.forEach((s) => {
    incrementCount(propertyTypes, s.propertyType);
    incrementCount(cities, s.city);
    incrementCount(localities, s.locality);
    if (s.listingType === "sale" || s.listingType === "rent") {
      listingTypes[s.listingType] += 1;
      if (s.minPrice) recordBudgetSample(budgetBuckets, s.listingType, s.minPrice);
      if (s.maxPrice) recordBudgetSample(budgetBuckets, s.listingType, s.maxPrice);
    }
  });

  const recentSearchFilters = searches.slice(0, 5).map((s) => ({
    search: s.search || "",
    city: s.city || "",
    locality: s.locality || "",
    propertyType: s.propertyType || "",
    listingType: s.listingType || "",
    furnishing: s.furnishing || "",
    minPrice: s.minPrice || "",
    maxPrice: s.maxPrice || "",
    bedrooms: s.bedrooms || "",
    source: s.source || "manual",
    searchedAt: s.searchedAt,
  }));

  return {
    topPropertyTypes: toSortedArray(propertyTypes, 7),
    topCities: toSortedArray(cities, 10),
    topLocalities: toSortedArray(localities, 10),
    topAmenities: toSortedArray(amenities, 10),
    listingTypeAffinity: listingTypes,
    budgetSignals: {
      sale: summarizeBudget(budgetBuckets.sale),
      rent: summarizeBudget(budgetBuckets.rent),
    },
    recentSearchFilters,
    activityCounts: {
      recentlyViewed: validViewed.length,
      searches: searches.length,
      favorites: validFavorites.length,
      inquiries: validInquiries.length,
      events: (activity?.events || []).length,
    },
    generatedAt: new Date(),
  };
};

module.exports = {
  MAX_RECENTLY_VIEWED,
  MAX_SEARCH_HISTORY,
  MAX_EVENTS,
  VIEW_DEDUP_WINDOW_MS,
  buildSearchKey,
  logActivityEvent,
  getRecommendationSignals,
};
