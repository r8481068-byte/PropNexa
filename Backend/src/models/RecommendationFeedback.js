const mongoose = require("mongoose");

const FEEDBACK_TYPES = [
  "like",
  "not_interested",
  "not_relevant",
  "already_seen",
];

const RECOMMENDATION_TYPES = ["personalized", "similar", "trending"];

const recommendationFeedbackSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    property: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Property",
      required: true,
    },
    recommendationType: {
      type: String,
      enum: RECOMMENDATION_TYPES,
      default: "personalized",
    },
    feedbackType: {
      type: String,
      enum: FEEDBACK_TYPES,
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

// Prevent duplicate feedback per user + property + recommendation context
recommendationFeedbackSchema.index(
  { user: 1, property: 1, recommendationType: 1 },
  { unique: true }
);
recommendationFeedbackSchema.index({ user: 1, updatedAt: -1 });

const RecommendationFeedback = mongoose.model(
  "RecommendationFeedback",
  recommendationFeedbackSchema
);

module.exports = RecommendationFeedback;
module.exports.FEEDBACK_TYPES = FEEDBACK_TYPES;
module.exports.RECOMMENDATION_TYPES = RECOMMENDATION_TYPES;
