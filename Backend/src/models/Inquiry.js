const mongoose = require("mongoose");

const inquirySchema = new mongoose.Schema(
  {
    property: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Property",
      required: true,
    },
    buyer: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true,
      minlength: 2,
      maxlength: 100,
    },
    email: {
      type: String,
      required: [true, "Email is required"],
      trim: true,
      lowercase: true,
      match: [
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
        "Please enter a valid email address",
      ],
    },
    phone: {
      type: String,
      required: [true, "Phone number is required"],
      trim: true,
      minlength: 7,
      maxlength: 20,
    },
    message: {
      type: String,
      required: [true, "Message is required"],
      trim: true,
      minlength: 10,
      maxlength: 1000,
    },
    status: {
      type: String,
      enum: ["pending", "viewed", "replied", "closed"],
      default: "pending",
    },

    // Phase 9.4: Separate admin tracking status (never overwrites buyer-owner status)
    adminStatus: {
      type: String,
      enum: ["new", "contacted", "in_progress", "closed"],
      default: "new",
    },

    adminNotes: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
    },
  },
  {
    timestamps: true,
  }
);

inquirySchema.index({ buyer: 1, createdAt: -1 });
inquirySchema.index({ owner: 1, createdAt: -1 });
inquirySchema.index({ property: 1, buyer: 1, status: 1 });

const Inquiry = mongoose.model("Inquiry", inquirySchema);

module.exports = Inquiry;
