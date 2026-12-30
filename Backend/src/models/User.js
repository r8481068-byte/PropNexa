
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true,
      minlength: 2,
      maxlength: 50,
    },

    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      trim: true,
      match: [
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
        "Please enter a valid email address",
      ],
    },

    password: {
      type: String,
      required: [true, "Password is required"],
      minlength: 8,
      select: false,
    },

    phone: {
      type: String,
      trim: true,
      default: "",
    },

    address: {
      type: String,
      trim: true,
      maxlength: 300,
      default: "",
    },

    role: {
      type: String,
      enum: ["buyer", "owner", "admin"],
      default: "buyer",
    },

    profileImage: {
      url: {
        type: String,
        default: "",
      },
      publicId: {
        type: String,
        default: "",
      },
    },

    isVerified: {
      type: Boolean,
      default: false,
    },

    isBlocked: {
      type: Boolean,
      default: false,
    },

    // Phase 9.2: Moderation metadata (backward-compatible)
    blockReason: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
    },

    blockedAt: {
      type: Date,
      default: null,
    },

    blockedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },

    // Phase 7.1: Buyer property preferences for personalized recommendations
    preferences: {
      type: new mongoose.Schema(
        {
          preferredCities: {
            type: [String],
            default: [],
          },
          preferredStates: {
            type: [String],
            default: [],
          },
          preferredLocalities: {
            type: [String],
            default: [],
          },
          listingType: {
            type: String,
            enum: ["", "sale", "rent"],
            default: "",
          },
          minBudget: {
            type: Number,
            min: [0, "Minimum budget cannot be negative"],
            default: null,
          },
          maxBudget: {
            type: Number,
            min: [0, "Maximum budget cannot be negative"],
            default: null,
          },
          propertyTypes: {
            type: [String],
            enum: [
              "apartment",
              "house",
              "villa",
              "plot",
              "commercial",
              "office",
              "studio",
            ],
            default: [],
          },
          bedrooms: {
            type: Number,
            min: [0, "Bedrooms cannot be negative"],
            max: [50, "Bedrooms cannot exceed 50"],
            default: null,
          },
          bathrooms: {
            type: Number,
            min: [0, "Bathrooms cannot be negative"],
            max: [50, "Bathrooms cannot exceed 50"],
            default: null,
          },
          furnishing: {
            type: String,
            enum: ["", "furnished", "semi-furnished", "unfurnished"],
            default: "",
          },
          minArea: {
            type: Number,
            min: [0, "Minimum area cannot be negative"],
            default: null,
          },
          amenities: {
            type: [String],
            default: [],
          },
          updatedAt: {
            type: Date,
            default: null,
          },
        },
        { _id: false }
      ),
      default: () => ({}),
    },

    // Phase 10.6: User notification preferences (all enabled by default)
    notificationPreferences: {
      type: new mongoose.Schema(
        {
          inquiry: {
            type: Boolean,
            default: true,
          },
          chat: {
            type: Boolean,
            default: true,
          },
          propertyApproval: {
            type: Boolean,
            default: true,
          },
          propertyRejection: {
            type: Boolean,
            default: true,
          },
          adminUpdates: {
            type: Boolean,
            default: true,
          },
          appointments: {
            type: Boolean,
            default: true,
          },
          updatedAt: {
            type: Date,
            default: null,
          },
        },
        { _id: false }
      ),
      default: () => ({}),
    },
  },
  {
    timestamps: true,
  }
);

// Hash password before saving
userSchema.pre("save", async function () {
  if (!this.isModified("password")) {
    return;
  }

  this.password = await bcrypt.hash(this.password, 12);
});

// Compare entered password with hashed password
userSchema.methods.comparePassword = async function (enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

// Create User model
const User = mongoose.model("User", userSchema);

module.exports = User;
