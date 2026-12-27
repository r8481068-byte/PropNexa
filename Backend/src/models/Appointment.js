const mongoose = require("mongoose");
const {
  APPOINTMENT_STATUSES,
  VISIT_TYPES,
} = require("../utils/appointmentStatus");
const { DEFAULT_TIMEZONE } = require("../utils/timeSlotUtils");

const rescheduleHistorySchema = new mongoose.Schema(
  {
    previousDate: { type: String, required: true },
    previousStartTime: { type: String, required: true },
    previousEndTime: { type: String, required: true },
    proposedDate: { type: String, required: true },
    proposedStartTime: { type: String, required: true },
    proposedEndTime: { type: String, required: true },
    requestedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    requestedByRole: {
      type: String,
      enum: ["buyer", "owner"],
      required: true,
    },
    action: {
      type: String,
      enum: ["requested", "proposed", "accepted", "rejected", "cancelled"],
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
  { _id: true }
);

const pendingRescheduleSchema = new mongoose.Schema(
  {
    proposedDate: { type: String, required: true },
    proposedStartTime: { type: String, required: true },
    proposedEndTime: { type: String, required: true },
    proposedStartAtUtc: { type: Date, required: true },
    proposedEndAtUtc: { type: Date, required: true },
    requestedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    requestedByRole: {
      type: String,
      enum: ["buyer", "owner"],
      required: true,
    },
    reason: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
    },
    requestedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { _id: false }
);

const appointmentSchema = new mongoose.Schema(
  {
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
    property: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Property",
      required: true,
    },
    inquiry: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Inquiry",
      default: null,
    },
    conversation: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Conversation",
      default: null,
    },

    // Canonical local date & slot strings in `timezone`
    appointmentDate: {
      type: String,
      required: true,
      match: /^\d{4}-\d{2}-\d{2}$/,
    },
    startTime: {
      type: String,
      required: true,
      match: /^([01]\d|2[0-3]):([0-5]\d)$/,
    },
    endTime: {
      type: String,
      required: true,
      match: /^([01]\d|2[0-3]):([0-5]\d)$/,
    },
    timezone: {
      type: String,
      default: DEFAULT_TIMEZONE,
      trim: true,
    },

    // Authoritative UTC instants for overlap queries, reminders, and sorting
    startAtUtc: {
      type: Date,
      required: true,
    },
    endAtUtc: {
      type: Date,
      required: true,
    },

    // Unique per owner+date+startTime when status === "confirmed" (partial unique index below)
    slotKey: {
      type: String,
      required: true,
      trim: true,
    },

    status: {
      type: String,
      enum: APPOINTMENT_STATUSES,
      default: "pending",
    },
    // Stores the status before a reschedule request so rejecting a proposal restores cleanly
    statusBeforeReschedule: {
      type: String,
      enum: ["", "pending", "confirmed"],
      default: "",
    },
    visitType: {
      type: String,
      enum: VISIT_TYPES,
      default: "in_person",
    },
    buyerMessage: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
    },
    ownerNotes: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
    },
    cancellationReason: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
    },
    cancelledBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      default: null,
    },
    cancelledAt: {
      type: Date,
      default: null,
    },
    rejectionReason: {
      type: String,
      trim: true,
      maxlength: 500,
      default: "",
    },
    pendingReschedule: {
      type: pendingRescheduleSchema,
      default: null,
    },
    rescheduleHistory: {
      type: [rescheduleHistorySchema],
      default: [],
    },
    reminderSentAt: {
      type: Date,
      default: null,
    },
    completedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

// Concurrency-safe guarantee: NO two confirmed appointments can ever share the same owner+date+startTime
appointmentSchema.index(
  { slotKey: 1 },
  {
    unique: true,
    partialFilterExpression: { status: "confirmed" },
    name: "unique_confirmed_owner_slot",
  }
);

// Query-driven indexes
appointmentSchema.index({ buyer: 1, startAtUtc: -1 });
appointmentSchema.index({ buyer: 1, status: 1, startAtUtc: 1 });
appointmentSchema.index({ owner: 1, appointmentDate: 1, status: 1 });
appointmentSchema.index({ owner: 1, startAtUtc: -1 });
appointmentSchema.index({ property: 1, appointmentDate: 1, status: 1 });
appointmentSchema.index({ status: 1, startAtUtc: 1 });

const Appointment = mongoose.model("Appointment", appointmentSchema);

module.exports = Appointment;
