
const mongoose = require("mongoose");

const propertySchema = new mongoose.Schema(
  {
    // Basic property information
    title: {
      type: String,
      required: [true, "Property title is required"],
      trim: true,
      minlength: 5,
      maxlength: 150,
    },

    description: {
      type: String,
      required: [true, "Property description is required"],
      trim: true,
      minlength: 20,
      maxlength: 3000,
    },

    propertyType: {
      type: String,
      required: true,
      enum: [
        "apartment",
        "house",
        "villa",
        "plot",
        "commercial",
        "office",
        "studio",
      ],
    },

    // Optional Owner-selected granular category/subtype (maps cleanly onto propertyType)
    propertySubtype: {
      type: String,
      trim: true,
      maxlength: 60,
      default: "",
    },

    listingType: {
      type: String,
      required: true,
      enum: ["sale", "rent"],
    },

    // Price and area
    price: {
      type: Number,
      required: true,
      min: 1,
    },

    area: {
      type: Number,
      required: true,
      min: 1,
    },

    areaUnit: {
      type: String,
      enum: ["sqft", "sqm", "sqyd"],
      default: "sqft",
    },

    // Property details
    bedrooms: {
      type: Number,
      min: 0,
      default: 0,
    },

    bathrooms: {
      type: Number,
      min: 0,
      default: 0,
    },

    balconies: {
      type: Number,
      min: 0,
      default: 0,
    },

    furnishing: {
      type: String,
      enum: ["furnished", "semi-furnished", "unfurnished"],
      default: "unfurnished",
    },

    amenities: {
      type: [String],
      default: [],
    },

    // Optional extended pricing breakdown (primary price stays in `price` for search compatibility)
    pricing: {
      securityDeposit: {
        type: Number,
        min: 0,
        default: null,
      },
      maintenanceCharges: {
        type: Number,
        min: 0,
        default: null,
      },
    },

    // Optional category-specific details (backward-compatible)
    details: {
      carpetArea: {
        type: Number,
        min: 0,
        default: null,
      },
      floorNumber: {
        type: Number,
        default: null,
      },
      totalFloors: {
        type: Number,
        min: 0,
        default: null,
      },
      parking: {
        type: String,
        trim: true,
        maxlength: 80,
        default: "",
      },
      plotFacing: {
        type: String,
        trim: true,
        maxlength: 40,
        default: "",
      },
      roadWidth: {
        type: String,
        trim: true,
        maxlength: 60,
        default: "",
      },
      cornerPlot: {
        type: Boolean,
        default: false,
      },
      boundaryWall: {
        type: Boolean,
        default: false,
      },
      landApprovalDetails: {
        type: String,
        trim: true,
        maxlength: 500,
        default: "",
      },
      commercialSubtype: {
        type: String,
        trim: true,
        maxlength: 60,
        default: "",
      },
      washrooms: {
        type: Number,
        min: 0,
        default: null,
      },
      suitableBusinessType: {
        type: String,
        trim: true,
        maxlength: 200,
        default: "",
      },
    },

    // Property address
    address: {
      type: String,
      required: true,
      trim: true,
    },

    district: {
      type: String,
      trim: true,
      maxlength: 100,
      default: "",
    },

    city: {
      type: String,
      required: true,
      trim: true,
    },

    state: {
      type: String,
      required: true,
      trim: true,
    },

    pincode: {
      type: String,
      required: true,
      trim: true,
    },

    country: {
      type: String,
      default: "India",
    },

    // Optional GeoJSON location (only stored when real coordinates are supplied)
    location: {
      type: {
        type: String,
        enum: ["Point"],
      },

      coordinates: {
        type: [Number],
        validate: {
          validator: function (coordinates) {
            if (!coordinates || coordinates.length === 0) return true;
            return (
              coordinates.length === 2 &&
              Number.isFinite(coordinates[0]) &&
              Number.isFinite(coordinates[1]) &&
              coordinates[0] >= -180 &&
              coordinates[0] <= 180 &&
              coordinates[1] >= -90 &&
              coordinates[1] <= 90
            );
          },
          message: "Invalid location coordinates",
        },
      },
    },

    // Property images (cover image is always stored at index 0)
    images: {
      type: [
        {
          url: {
            type: String,
            required: true,
          },

          publicId: {
            type: String,
            required: true,
          },
        },
      ],
      default: [],
    },

    // Optional property videos (max 2 enforced in controller)
    videos: {
      type: [
        {
          url: {
            type: String,
            required: true,
          },
          publicId: {
            type: String,
            required: true,
          },
        },
      ],
      default: [],
    },

    // Property owner
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },

    // Admin verification
    status: {
      type: String,
      enum: ["pending", "approved", "rejected", "sold", "rented"],
      default: "pending",
    },

    rejectionReason: {
      type: String,
      default: "",
      trim: true,
    },

    // Phase 9.3: Soft removal & verification history (backward-compatible)
    isRemoved: {
      type: Boolean,
      default: false,
    },

    removalReason: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
    },

    removedAt: {
      type: Date,
      default: null,
    },

    removedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    verificationHistory: {
      type: [
        {
          admin: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
          },
          action: {
            type: String,
            enum: ["approved", "rejected", "removed"],
            required: true,
          },
          reason: {
            type: String,
            trim: true,
            maxlength: 500,
            default: "",
          },
          timestamp: {
            type: Date,
            default: Date.now,
          },
        },
      ],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);


// ========================================
// DATABASE INDEXES
// ========================================

// Search properties by location
propertySchema.index({ location: "2dsphere" });

// Filter properties by owner
propertySchema.index({ owner: 1 });

// Filter by city
propertySchema.index({ city: 1 });

// Filter by price
propertySchema.index({ price: 1 });

// Filter by listing type and status
propertySchema.index({ listingType: 1, status: 1 });

// Filter by property type and city
propertySchema.index({ propertyType: 1, city: 1 });

// Phase 5 search & sorting optimization indexes
propertySchema.index({ status: 1, createdAt: -1 });
propertySchema.index({ area: 1 });
propertySchema.index({ state: 1 });
propertySchema.index({ status: 1, bedrooms: 1, bathrooms: 1 });
propertySchema.index({ status: 1, furnishing: 1 });

// Owner portal filtering & analytics indexes
propertySchema.index({ owner: 1, status: 1, createdAt: -1 });
propertySchema.index({ owner: 1, propertySubtype: 1, state: 1, district: 1 });


// Create model
const Property = mongoose.model("Property", propertySchema);

module.exports = Property;
