const mongoose = require("mongoose");

const ACTIVITY_TYPES = [
  "property_view",
  "search",
  "favorite_add",
  "favorite_remove",
  "inquiry_create",
  "inquiry_status_update",
];

const ACTIVITY_SOURCES = ["manual", "ai", "web"];

const searchEntrySchema = new mongoose.Schema(
  {
    search: { type: String, trim: true, maxlength: 100, default: "" },
    city: { type: String, trim: true, maxlength: 100, default: "" },
    locality: { type: String, trim: true, maxlength: 100, default: "" },
    propertyType: { type: String, trim: true, maxlength: 40, default: "" },
    listingType: { type: String, trim: true, maxlength: 20, default: "" },
    furnishing: { type: String, trim: true, maxlength: 30, default: "" },
    minPrice: { type: String, trim: true, maxlength: 20, default: "" },
    maxPrice: { type: String, trim: true, maxlength: 20, default: "" },
    bedrooms: { type: String, trim: true, maxlength: 10, default: "" },
    minArea: { type: String, trim: true, maxlength: 20, default: "" },
    maxArea: { type: String, trim: true, maxlength: 20, default: "" },
    source: {
      type: String,
      enum: ["manual", "ai"],
      default: "manual",
    },
    searchedAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const viewedEntrySchema = new mongoose.Schema(
  {
    property: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Property",
      required: true,
    },
    viewedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const activityEventSchema = new mongoose.Schema(
  {
    activityType: {
      type: String,
      enum: ACTIVITY_TYPES,
      required: true,
    },
    property: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Property",
      default: null,
    },
    source: {
      type: String,
      enum: ACTIVITY_SOURCES,
      default: "web",
    },
    // Safe structured metadata only (NO messages, emails, phones, tokens, or raw prompts)
    metadata: {
      city: { type: String, trim: true, maxlength: 100, default: "" },
      propertyType: { type: String, trim: true, maxlength: 40, default: "" },
      listingType: { type: String, trim: true, maxlength: 20, default: "" },
      status: { type: String, trim: true, maxlength: 30, default: "" },
    },
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const userActivitySchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },
    recentlyViewed: {
      type: [viewedEntrySchema],
      default: [],
    },
    searchHistory: {
      type: [searchEntrySchema],
      default: [],
    },
    events: {
      type: [activityEventSchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

// Compound index for querying buyer events by type & recency
userActivitySchema.index({
  user: 1,
  "events.activityType": 1,
  "events.createdAt": -1,
});

const UserActivity = mongoose.model("UserActivity", userActivitySchema);

module.exports = UserActivity;
module.exports.ACTIVITY_TYPES = ACTIVITY_TYPES;
module.exports.ACTIVITY_SOURCES = ACTIVITY_SOURCES;
