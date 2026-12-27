const mongoose = require("mongoose");
const { DEFAULT_TIMEZONE } = require("../utils/timeSlotUtils");

const timeWindowSchema = new mongoose.Schema(
  {
    start: {
      type: String,
      required: true,
      match: /^([01]\d|2[0-3]):([0-5]\d)$/,
    },
    end: {
      type: String,
      required: true,
      match: /^([01]\d|2[0-3]):([0-5]\d)$/,
    },
  },
  { _id: false }
);

const weekdayScheduleSchema = new mongoose.Schema(
  {
    dayOfWeek: {
      type: Number,
      required: true,
      min: 0,
      max: 6,
    },
    enabled: {
      type: Boolean,
      default: false,
    },
    windows: {
      type: [timeWindowSchema],
      default: [],
    },
    breaks: {
      type: [timeWindowSchema],
      default: [],
    },
  },
  { _id: false }
);

const blockedDateSchema = new mongoose.Schema(
  {
    date: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
    },
    reason: {
      type: String,
      trim: true,
      maxlength: 200,
      default: "Unavailable",
    },
    allDay: {
      type: Boolean,
      default: true,
    },
    startTime: {
      type: String,
      default: "",
    },
    endTime: {
      type: String,
      default: "",
    },
  },
  { _id: true }
);

const ownerAvailabilitySchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    // null = owner's default schedule shared across all their properties
    property: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Property",
      default: null,
    },
    timezone: {
      type: String,
      default: DEFAULT_TIMEZONE,
      trim: true,
    },
    slotDurationMinutes: {
      type: Number,
      enum: [30, 45, 60],
      default: 30,
    },
    minAdvanceHours: {
      type: Number,
      min: 0,
      max: 168,
      default: 2,
    },
    maxAdvanceDays: {
      type: Number,
      min: 1,
      max: 90,
      default: 30,
    },
    dailyLimit: {
      type: Number,
      min: 1,
      max: 20,
      default: 8,
    },
    weeklySchedule: {
      type: [weekdayScheduleSchema],
      default: [],
    },
    blockedDates: {
      type: [blockedDateSchema],
      default: [],
    },
  },
  {
    timestamps: true,
  }
);

ownerAvailabilitySchema.index({ owner: 1, property: 1 }, { unique: true });

const OwnerAvailability = mongoose.model(
  "OwnerAvailability",
  ownerAvailabilitySchema
);

module.exports = OwnerAvailability;
