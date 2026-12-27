const mongoose = require("mongoose");

const MAX_COMPARE_PROPERTIES = 4;

const comparisonSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    title: {
      type: String,
      required: [true, "Comparison title is required"],
      trim: true,
      minlength: [2, "Title must be at least 2 characters"],
      maxlength: [80, "Title cannot exceed 80 characters"],
    },
    properties: {
      type: [
        {
          type: mongoose.Schema.Types.ObjectId,
          ref: "Property",
          required: true,
        },
      ],
      validate: {
        validator: function (arr) {
          if (!Array.isArray(arr) || arr.length < 1 || arr.length > MAX_COMPARE_PROPERTIES) {
            return false;
          }
          const unique = new Set(arr.map((id) => String(id)));
          return unique.size === arr.length;
        },
        message: `Comparison must contain 1 to ${MAX_COMPARE_PROPERTIES} unique properties`,
      },
    },
  },
  {
    timestamps: true,
  }
);

comparisonSchema.index({ user: 1, updatedAt: -1 });

const Comparison = mongoose.model("Comparison", comparisonSchema);

module.exports = Comparison;
module.exports.MAX_COMPARE_PROPERTIES = MAX_COMPARE_PROPERTIES;
