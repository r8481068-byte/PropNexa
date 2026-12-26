const mongoose = require("mongoose");

const searchEntrySchema = new mongoose.Schema(
  {
    search: { type: String, trim: true, maxlength: 100, default: "" },
    city: { type: String, trim: true, maxlength: 100, default: "" },
    propertyType: { type: String, trim: true, maxlength: 40, default: "" },
    listingType: { type: String, trim: true, maxlength: 20, default: "" },
    minPrice: { type: String, trim: true, maxlength: 20, default: "" },
    maxPrice: { type: String, trim: true, maxlength: 20, default: "" },
    bedrooms: { type: String, trim: true, maxlength: 10, default: "" },
    minArea: { type: String, trim: true, maxlength: 20, default: "" },
    maxArea: { type: String, trim: true, maxlength: 20, default: "" },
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
  },
  {
    timestamps: true,
  }
);

const UserActivity = mongoose.model("UserActivity", userActivitySchema);

module.exports = UserActivity;
