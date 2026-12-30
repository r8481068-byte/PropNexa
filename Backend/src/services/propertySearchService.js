const Property = require("../models/Property");

// Shared Phase 5 & Phase 6 allowlists (single source of truth)
const ALLOWED_PROPERTY_TYPES = [
  "apartment",
  "house",
  "villa",
  "plot",
  "commercial",
  "office",
  "studio",
];
const ALLOWED_LISTING_TYPES = ["sale", "rent"];
const ALLOWED_FURNISHING_TYPES = ["furnished", "semi-furnished", "unfurnished"];
const ALLOWED_SORT_KEYS = [
  "newest",
  "oldest",
  "price-low",
  "price-high",
  "area-low",
  "area-high",
  "nearest",
  "relevant",
];
const ALLOWED_FILTER_KEYS = [
  "search",
  "city",
  "state",
  "locality",
  "propertyType",
  "listingType",
  "furnishing",
  "bedrooms",
  "bathrooms",
  "minPrice",
  "maxPrice",
  "minArea",
  "maxArea",
  "amenities",
];
const SEARCH_STOP_WORDS = new Set([
  "in",
  "at",
  "on",
  "of",
  "to",
  "for",
  "the",
  "a",
  "an",
  "with",
  "and",
  "or",
  "near",
  "is",
]);

const MAX_LIMIT = 50;
const MAX_SEARCH_LENGTH = 100;
const MAX_SEARCH_TOKENS = 6;
const MAX_AMENITIES_FILTER = 15;
const MAX_RADIUS_KM = 500;

class PropertySearchError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.name = "PropertySearchError";
    this.statusCode = statusCode;
  }
}

const escapeRegex = (value) =>
  value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const isPlainStringOrEmpty = (value) =>
  value === undefined || typeof value === "string";

// Safe server-side relevance scoring for keyword search
const buildRelevanceStage = (tokens) => ({
  $addFields: {
    relevanceScore: {
      $add: tokens.map((token) => {
        const pattern = escapeRegex(token);
        return {
          $add: [
            {
              $cond: [
                { $regexMatch: { input: "$title", regex: pattern, options: "i" } },
                4,
                0,
              ],
            },
            {
              $cond: [
                { $regexMatch: { input: "$city", regex: pattern, options: "i" } },
                3,
                0,
              ],
            },
            {
              $cond: [
                { $regexMatch: { input: "$address", regex: pattern, options: "i" } },
                3,
                0,
              ],
            },
            {
              $cond: [
                {
                  $regexMatch: {
                    input: "$propertyType",
                    regex: pattern,
                    options: "i",
                  },
                },
                3,
                0,
              ],
            },
            {
              $cond: [
                { $regexMatch: { input: "$state", regex: pattern, options: "i" } },
                2,
                0,
              ],
            },
            {
              $cond: [
                {
                  $regexMatch: {
                    input: "$description",
                    regex: pattern,
                    options: "i",
                  },
                },
                1,
                0,
              ],
            },
          ],
        };
      }),
    },
  },
});

const OWNER_LOOKUP_STAGE = [
  {
    $lookup: {
      from: "users",
      localField: "owner",
      foreignField: "_id",
      pipeline: [{ $project: { _id: 1, name: 1, profileImage: 1 } }],
      as: "owner",
    },
  },
  {
    $unwind: {
      path: "$owner",
      preserveNullAndEmptyArrays: true,
    },
  },
];

/**
 * Reusable Phase 5 search engine operating strictly on approved properties.
 * Accepts query params (strings or pre-validated primitives for internal calls).
 */
const searchApprovedProperties = async (rawQuery = {}) => {
  const query = { ...rawQuery };

  // Block operator / bracket-notation NoSQL injection keys
  for (const rawKey of Object.keys(query)) {
    if (rawKey.includes("$") || rawKey.includes("[") || rawKey.includes("]")) {
      throw new PropertySearchError(400, "Invalid query parameter");
    }
  }

  // Normalize internal numeric/array values to strings safely
  const singleValueKeys = [
    "page",
    "limit",
    "search",
    "city",
    "state",
    "locality",
    "propertyType",
    "listingType",
    "furnishing",
    "bedrooms",
    "bathrooms",
    "minPrice",
    "maxPrice",
    "minArea",
    "maxArea",
    "lat",
    "lng",
    "radius",
    "sort",
  ];

  for (const key of singleValueKeys) {
    if (typeof query[key] === "number" && Number.isFinite(query[key])) {
      query[key] = String(query[key]);
    }
    if (!isPlainStringOrEmpty(query[key])) {
      throw new PropertySearchError(400, `Invalid ${key} parameter`);
    }
  }

  // Pagination validation
  let page = 1;
  if (query.page !== undefined && query.page !== "") {
    if (!/^\d+$/.test(query.page) || Number(query.page) < 1) {
      throw new PropertySearchError(400, "Invalid page number");
    }
    page = Math.min(10000, Number(query.page));
  }

  let limit = 10;
  if (query.limit !== undefined && query.limit !== "") {
    if (!/^\d+$/.test(query.limit) || Number(query.limit) < 1) {
      throw new PropertySearchError(400, "Invalid limit value");
    }
    limit = Math.min(MAX_LIMIT, Number(query.limit));
  }

  const skip = (page - 1) * limit;

  // Hard security boundary: ONLY approved, non-removed properties are publicly searchable
  const filter = {
    status: "approved",
    isRemoved: { $ne: true },
    isRemoved: { $ne: true },
  };

  // Multi-token keyword search (case-insensitive, escaped regex)
  let searchTokens = [];
  if (query.search && query.search.trim()) {
    const rawSearch = query.search.trim();
    if (rawSearch.length > MAX_SEARCH_LENGTH) {
      throw new PropertySearchError(
        400,
        `Search query must not exceed ${MAX_SEARCH_LENGTH} characters`
      );
    }

    const rawTokens = rawSearch
      .split(/\s+/)
      .map((t) => t.trim())
      .filter((t) => t.length > 0 && !SEARCH_STOP_WORDS.has(t.toLowerCase()));

    searchTokens = (rawTokens.length > 0 ? rawTokens : [rawSearch]).slice(
      0,
      MAX_SEARCH_TOKENS
    );

    filter.$and = filter.$and || [];
    for (const token of searchTokens) {
      const tokenRegex = new RegExp(escapeRegex(token), "i");
      filter.$and.push({
        $or: [
          { title: tokenRegex },
          { description: tokenRegex },
          { address: tokenRegex },
          { city: tokenRegex },
          { state: tokenRegex },
          { pincode: tokenRegex },
          { propertyType: tokenRegex },
        ],
      });
    }
  }

  // Location text filters
  if (query.city && query.city.trim()) {
    const cityVal = query.city.trim();
    if (cityVal.length > MAX_SEARCH_LENGTH) {
      throw new PropertySearchError(400, "City filter is too long");
    }
    filter.city = new RegExp(escapeRegex(cityVal), "i");
  }

  if (query.state && query.state.trim()) {
    const stateVal = query.state.trim();
    if (stateVal.length > MAX_SEARCH_LENGTH) {
      throw new PropertySearchError(400, "State filter is too long");
    }
    filter.state = new RegExp(escapeRegex(stateVal), "i");
  }

  if (query.locality && query.locality.trim()) {
    const localityVal = query.locality.trim();
    if (localityVal.length > MAX_SEARCH_LENGTH) {
      throw new PropertySearchError(400, "Locality filter is too long");
    }
    filter.address = new RegExp(escapeRegex(localityVal), "i");
  }

  // Enum filters
  if (query.propertyType && query.propertyType.trim()) {
    const val = query.propertyType.trim().toLowerCase();
    if (!ALLOWED_PROPERTY_TYPES.includes(val)) {
      throw new PropertySearchError(400, "Invalid property type filter");
    }
    filter.propertyType = val;
  }

  if (query.listingType && query.listingType.trim()) {
    const val = query.listingType.trim().toLowerCase();
    if (!ALLOWED_LISTING_TYPES.includes(val)) {
      throw new PropertySearchError(400, "Invalid listing type filter");
    }
    filter.listingType = val;
  }

  if (query.furnishing && query.furnishing.trim()) {
    const val = query.furnishing.trim().toLowerCase();
    if (!ALLOWED_FURNISHING_TYPES.includes(val)) {
      throw new PropertySearchError(400, "Invalid furnishing filter");
    }
    filter.furnishing = val;
  }

  // Bedrooms ($gte)
  if (query.bedrooms !== undefined && query.bedrooms !== "") {
    const bedroomsNum = Number(query.bedrooms);
    if (!Number.isInteger(bedroomsNum) || bedroomsNum < 0 || bedroomsNum > 50) {
      throw new PropertySearchError(400, "Invalid bedrooms filter");
    }
    filter.bedrooms = { $gte: bedroomsNum };
  }

  // Bathrooms ($gte)
  if (query.bathrooms !== undefined && query.bathrooms !== "") {
    const bathroomsNum = Number(query.bathrooms);
    if (!Number.isInteger(bathroomsNum) || bathroomsNum < 0 || bathroomsNum > 50) {
      throw new PropertySearchError(400, "Invalid bathrooms filter");
    }
    filter.bathrooms = { $gte: bathroomsNum };
  }

  // Amenities ($all, case-insensitive)
  if (query.amenities !== undefined && query.amenities !== "") {
    const rawList = Array.isArray(query.amenities)
      ? query.amenities
      : [query.amenities];

    const cleanedAmenities = [];
    for (const item of rawList) {
      if (typeof item !== "string") {
        throw new PropertySearchError(400, "Invalid amenities filter");
      }
      for (const part of item.split(",")) {
        const trimmed = part.trim();
        if (trimmed.length > 50) {
          throw new PropertySearchError(400, "Amenity filter value is too long");
        }
        if (trimmed) cleanedAmenities.push(trimmed);
      }
    }

    const uniqueAmenities = [...new Set(cleanedAmenities)].slice(
      0,
      MAX_AMENITIES_FILTER
    );
    if (uniqueAmenities.length > 0) {
      filter.amenities = {
        $all: uniqueAmenities.map(
          (name) => new RegExp(`^${escapeRegex(name)}$`, "i")
        ),
      };
    }
  }

  // Area range filters
  if (
    (query.minArea !== undefined && query.minArea !== "") ||
    (query.maxArea !== undefined && query.maxArea !== "")
  ) {
    filter.area = {};

    if (query.minArea !== undefined && query.minArea !== "") {
      filter.area.$gte = Number(query.minArea);
    }

    if (query.maxArea !== undefined && query.maxArea !== "") {
      filter.area.$lte = Number(query.maxArea);
    }

    if (
      (filter.area.$gte !== undefined &&
        (!Number.isFinite(filter.area.$gte) || filter.area.$gte < 0)) ||
      (filter.area.$lte !== undefined &&
        (!Number.isFinite(filter.area.$lte) || filter.area.$lte < 0))
    ) {
      throw new PropertySearchError(400, "Invalid area filter");
    }

    if (
      filter.area.$gte !== undefined &&
      filter.area.$lte !== undefined &&
      filter.area.$gte > filter.area.$lte
    ) {
      throw new PropertySearchError(
        400,
        "Minimum area cannot exceed maximum area"
      );
    }
  }

  // Price range filters
  if (
    (query.minPrice !== undefined && query.minPrice !== "") ||
    (query.maxPrice !== undefined && query.maxPrice !== "")
  ) {
    filter.price = {};

    if (query.minPrice !== undefined && query.minPrice !== "") {
      filter.price.$gte = Number(query.minPrice);
    }

    if (query.maxPrice !== undefined && query.maxPrice !== "") {
      filter.price.$lte = Number(query.maxPrice);
    }

    if (
      (filter.price.$gte !== undefined &&
        (!Number.isFinite(filter.price.$gte) || filter.price.$gte < 0)) ||
      (filter.price.$lte !== undefined &&
        (!Number.isFinite(filter.price.$lte) || filter.price.$lte < 0))
    ) {
      throw new PropertySearchError(400, "Invalid price filter");
    }

    if (
      filter.price.$gte !== undefined &&
      filter.price.$lte !== undefined &&
      filter.price.$gte > filter.price.$lte
    ) {
      throw new PropertySearchError(
        400,
        "Minimum price cannot exceed maximum price"
      );
    }
  }

  // Geospatial search (GeoJSON order: [longitude, latitude])
  const hasLat = query.lat !== undefined && query.lat !== "";
  const hasLng = query.lng !== undefined && query.lng !== "";
  const hasRadius = query.radius !== undefined && query.radius !== "";
  let geoQuery = null;

  if (hasLat || hasLng) {
    if (!hasLat || !hasLng) {
      throw new PropertySearchError(
        400,
        "Both latitude (lat) and longitude (lng) are required for location search"
      );
    }

    const lat = Number(query.lat);
    const lng = Number(query.lng);
    const radiusKm = hasRadius ? Number(query.radius) : 10;

    if (
      !Number.isFinite(lat) ||
      !Number.isFinite(lng) ||
      lat < -90 ||
      lat > 90 ||
      lng < -180 ||
      lng > 180
    ) {
      throw new PropertySearchError(
        400,
        "Invalid latitude or longitude coordinates"
      );
    }

    if (!Number.isFinite(radiusKm) || radiusKm <= 0 || radiusKm > MAX_RADIUS_KM) {
      throw new PropertySearchError(
        400,
        `Radius must be between 0.1 and ${MAX_RADIUS_KM} km`
      );
    }

    geoQuery = { lat, lng, radiusKm };
  } else if (hasRadius) {
    throw new PropertySearchError(
      400,
      "Latitude and longitude are required when using radius"
    );
  }

  // Sorting allowlist validation
  const sortKey =
    query.sort !== undefined && query.sort !== ""
      ? query.sort.trim()
      : geoQuery
      ? "nearest"
      : "newest";

  if (!ALLOWED_SORT_KEYS.includes(sortKey)) {
    throw new PropertySearchError(400, "Invalid sort parameter");
  }

  const sortOptions = {
    newest: { createdAt: -1 },
    oldest: { createdAt: 1 },
    "price-low": { price: 1, createdAt: -1 },
    "price-high": { price: -1, createdAt: -1 },
    "area-low": { area: 1, createdAt: -1 },
    "area-high": { area: -1, createdAt: -1 },
    nearest: { distanceMeters: 1, createdAt: -1 },
    relevant: { relevanceScore: -1, createdAt: -1 },
  };

  let properties = [];
  let totalProperties = 0;

  if (geoQuery) {
    const pipeline = [
      {
        $geoNear: {
          near: {
            type: "Point",
            coordinates: [geoQuery.lng, geoQuery.lat],
          },
          distanceField: "distanceMeters",
          maxDistance: geoQuery.radiusKm * 1000,
          spherical: true,
          query: filter,
        },
      },
      ...(sortKey === "relevant" && searchTokens.length > 0
        ? [buildRelevanceStage(searchTokens)]
        : []),
      {
        $facet: {
          results: [
            { $sort: sortOptions[sortKey] || sortOptions.nearest },
            { $skip: skip },
            { $limit: limit },
            ...OWNER_LOOKUP_STAGE,
            {
              $addFields: {
                distanceKm: {
                  $round: [{ $divide: ["$distanceMeters", 1000] }, 2],
                },
              },
            },
            {
              $project: {
                rejectionReason: 0,
                distanceMeters: 0,
                relevanceScore: 0,
              },
            },
          ],
          totalCount: [{ $count: "count" }],
        },
      },
    ];

    const [aggResult] = await Property.aggregate(pipeline);
    properties = aggResult?.results || [];
    totalProperties = aggResult?.totalCount?.[0]?.count || 0;
  } else if (sortKey === "relevant" && searchTokens.length > 0) {
    const pipeline = [
      { $match: filter },
      buildRelevanceStage(searchTokens),
      {
        $facet: {
          results: [
            { $sort: sortOptions.relevant },
            { $skip: skip },
            { $limit: limit },
            ...OWNER_LOOKUP_STAGE,
            {
              $project: {
                rejectionReason: 0,
                relevanceScore: 0,
              },
            },
          ],
          totalCount: [{ $count: "count" }],
        },
      },
    ];

    const [aggResult] = await Property.aggregate(pipeline);
    properties = aggResult?.results || [];
    totalProperties = aggResult?.totalCount?.[0]?.count || 0;
  } else {
    const activeSort =
      sortKey === "nearest" || sortKey === "relevant"
        ? sortOptions.newest
        : sortOptions[sortKey];

    [properties, totalProperties] = await Promise.all([
      Property.find(filter)
        .select("-rejectionReason")
        .populate("owner", "name profileImage")
        .sort(activeSort)
        .skip(skip)
        .limit(limit)
        .lean(),

      Property.countDocuments(filter),
    ]);
  }

  return {
    properties,
    pagination: {
      currentPage: page,
      totalPages: Math.ceil(totalProperties / limit),
      totalProperties,
      limit,
      hasNextPage: page * limit < totalProperties,
      hasPrevPage: page > 1,
    },
    ...(geoQuery ? { locationSearch: geoQuery } : {}),
  };
};

module.exports = {
  ALLOWED_PROPERTY_TYPES,
  ALLOWED_LISTING_TYPES,
  ALLOWED_FURNISHING_TYPES,
  ALLOWED_SORT_KEYS,
  ALLOWED_FILTER_KEYS,
  MAX_LIMIT,
  MAX_SEARCH_LENGTH,
  MAX_AMENITIES_FILTER,
  PropertySearchError,
  searchApprovedProperties,
};
