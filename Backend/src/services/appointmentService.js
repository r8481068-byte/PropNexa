const mongoose = require("mongoose");
const Appointment = require("../models/Appointment");
const Property = require("../models/Property");
const Inquiry = require("../models/Inquiry");
const Conversation = require("../models/Conversation");
const { canTransition, isTerminalStatus } = require("../utils/appointmentStatus");
const { zonedDateTimeToUtc, isValidDateString, isValidTimeString } = require("../utils/timeSlotUtils");
const {
  AvailabilityError,
  getOrCreateOwnerAvailability,
  getAvailableSlotsForProperty,
} = require("./availabilityService");
const { notifyAppointmentEvent, formatVisitSlot } = require("./appointmentNotificationService");

class AppointmentError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.statusCode = statusCode;
  }
}

const buildSlotKey = (ownerId, dateStr, startTime) =>
  `${String(ownerId)}:${dateStr}:${startTime}`;

const populateAppointmentQuery = (query) =>
  query
    .populate("buyer", "name email profileImage phone")
    .populate("owner", "name email profileImage")
    .populate(
      "property",
      "title city state address price listingType propertyType images status isRemoved"
    )
    .populate("inquiry", "status")
    .populate("conversation", "_id");

const hasConfirmedOverlap = async ({ ownerId, startAtUtc, endAtUtc, excludeId = null }) => {
  const filter = {
    owner: ownerId,
    status: "confirmed",
    startAtUtc: { $lt: endAtUtc },
    endAtUtc: { $gt: startAtUtc },
  };
  if (excludeId && mongoose.isValidObjectId(excludeId)) {
    filter._id = { $ne: excludeId };
  }
  const conflict = await Appointment.findOne(filter).select("_id").lean();
  return Boolean(conflict);
};

const assertValidSlotForBooking = async ({ propertyId, dateStr, startTime, excludeAppointmentId = null }) => {
  let availabilityCheck;
  try {
    availabilityCheck = await getAvailableSlotsForProperty(propertyId, dateStr, {
      excludeAppointmentId,
    });
  } catch (err) {
    if (err instanceof AvailabilityError) {
      throw new AppointmentError(err.statusCode, err.message);
    }
    throw err;
  }

  const slot = (availabilityCheck.slots || []).find((s) => s.startTime === startTime);
  if (!slot) {
    throw new AppointmentError(
      400,
      availabilityCheck.reason || "Selected time slot is outside the owner's availability"
    );
  }
  if (!slot.available) {
    const code = slot.unavailableReason === "Already booked" ? 409 : 400;
    throw new AppointmentError(
      code,
      slot.unavailableReason || "Selected time slot is not available"
    );
  }
  return { slot, timezone: availabilityCheck.timezone };
};

const createAppointment = async ({ buyer, payload = {} }) => {
  const { propertyId, appointmentDate, startTime, buyerMessage = "", visitType = "in_person" } = payload;

  if (!mongoose.isValidObjectId(propertyId)) {
    throw new AppointmentError(400, "Invalid property ID");
  }
  if (!isValidDateString(appointmentDate)) {
    throw new AppointmentError(400, "Valid appointmentDate (YYYY-MM-DD) is required");
  }
  if (!isValidTimeString(startTime)) {
    throw new AppointmentError(400, "Valid startTime (HH:mm) is required");
  }
  if (visitType !== "in_person") {
    throw new AppointmentError(400, "Only in-person property visits are currently supported");
  }

  // Always derive owner from database — never trust frontend owner ID
  const property = await Property.findOne({
    _id: propertyId,
    status: "approved",
    isRemoved: { $ne: true },
  })
    .select("_id owner title city")
    .lean();

  if (!property) {
    throw new AppointmentError(404, "Approved property not found or unavailable for visits");
  }

  if (String(property.owner) === String(buyer._id)) {
    throw new AppointmentError(400, "Property owners cannot book visits on their own listing");
  }

  // Prevent duplicate active pending request from same buyer on exact same slot
  const duplicatePending = await Appointment.findOne({
    buyer: buyer._id,
    property: property._id,
    appointmentDate,
    startTime,
    status: { $in: ["pending", "confirmed", "reschedule_requested"] },
  })
    .select("_id")
    .lean();

  if (duplicatePending) {
    throw new AppointmentError(
      409,
      "You already have an active visit request for this property and time slot"
    );
  }

  const { slot, timezone } = await assertValidSlotForBooking({
    propertyId: property._id,
    dateStr: appointmentDate,
    startTime,
  });

  // Extra server-side overlap guard
  const conflict = await hasConfirmedOverlap({
    ownerId: property.owner,
    startAtUtc: slot.startAtUtc,
    endAtUtc: slot.endAtUtc,
  });
  if (conflict) {
    throw new AppointmentError(409, "This time slot has already been reserved");
  }

  // Link existing Inquiry & Conversation cleanly without creating duplicates or altering Inquiry status
  const [existingInquiry, existingConversation] = await Promise.all([
    Inquiry.findOne({ property: property._id, buyer: buyer._id, owner: property.owner })
      .sort({ createdAt: -1 })
      .select("_id")
      .lean(),
    Conversation.findOne({ property: property._id, buyer: buyer._id, owner: property.owner })
      .select("_id")
      .lean(),
  ]);

  const appointment = await Appointment.create({
    buyer: buyer._id,
    owner: property.owner,
    property: property._id,
    inquiry: existingInquiry?._id || null,
    conversation: existingConversation?._id || null,
    appointmentDate,
    startTime: slot.startTime,
    endTime: slot.endTime,
    timezone,
    startAtUtc: slot.startAtUtc,
    endAtUtc: slot.endAtUtc,
    slotKey: buildSlotKey(property.owner, appointmentDate, slot.startTime),
    status: "pending",
    visitType: "in_person",
    buyerMessage: String(buyerMessage || "").trim().slice(0, 500),
  });

  const populated = await populateAppointmentQuery(
    Appointment.findById(appointment._id)
  ).lean();

  await notifyAppointmentEvent({
    recipientId: property.owner,
    title: "New Property Visit Request",
    message: `${buyer.name} requested a visit for "${property.title}" on ${formatVisitSlot(appointment)}.`,
    type: "appointment_requested",
    appointment: populated,
    propertyTitle: property.title,
  });

  return populated;
};

const loadAuthorizedAppointment = async (appointmentId, user) => {
  if (!mongoose.isValidObjectId(appointmentId)) {
    throw new AppointmentError(400, "Invalid appointment ID");
  }
  const appointment = await Appointment.findById(appointmentId).populate(
    "property",
    "title owner status isRemoved"
  );
  if (!appointment) {
    throw new AppointmentError(404, "Appointment not found");
  }

  const uid = String(user._id);
  const isBuyer = String(appointment.buyer) === uid;
  const isOwner = String(appointment.owner) === uid;
  const isAdmin = user.role === "admin";

  if (!isBuyer && !isOwner && !isAdmin) {
    throw new AppointmentError(403, "You are not authorized to access this appointment");
  }
  return { appointment, actorRole: isBuyer ? "buyer" : isOwner ? "owner" : "admin" };
};

const confirmAppointment = async ({ appointmentId, user, ownerNotes }) => {
  const { appointment, actorRole } = await loadAuthorizedAppointment(appointmentId, user);
  if (actorRole !== "owner") {
    throw new AppointmentError(403, "Only the property owner can confirm this appointment");
  }
  if (!canTransition(appointment.status, "confirmed", "owner")) {
    throw new AppointmentError(409, `Cannot confirm an appointment with status "${appointment.status}"`);
  }
  if (appointment.status === "reschedule_requested") {
    throw new AppointmentError(
      409,
      "Use the reschedule accept/reject endpoint to respond to a pending reschedule proposal"
    );
  }
  if (appointment.startAtUtc.getTime() < Date.now()) {
    throw new AppointmentError(400, "Cannot confirm an appointment in the past");
  }

  // Re-verify daily limit & slot overlap
  const availability = await getOrCreateOwnerAvailability(appointment.owner);
  const confirmedSameDay = await Appointment.countDocuments({
    owner: appointment.owner,
    appointmentDate: appointment.appointmentDate,
    status: "confirmed",
    _id: { $ne: appointment._id },
  });
  if (confirmedSameDay >= (availability.dailyLimit || 8)) {
    throw new AppointmentError(409, "Daily confirmed appointment limit reached for this date");
  }

  const overlap = await hasConfirmedOverlap({
    ownerId: appointment.owner,
    startAtUtc: appointment.startAtUtc,
    endAtUtc: appointment.endAtUtc,
    excludeId: appointment._id,
  });
  if (overlap) {
    throw new AppointmentError(409, "This slot is already confirmed for another visit");
  }

  // Atomic conditional update guarded by partial unique index `unique_confirmed_owner_slot`
  const updateFields = {
    status: "confirmed",
    slotKey: buildSlotKey(appointment.owner, appointment.appointmentDate, appointment.startTime),
  };
  if (typeof ownerNotes === "string") {
    updateFields.ownerNotes = ownerNotes.trim().slice(0, 500);
  }

  let updated;
  try {
    updated = await Appointment.findOneAndUpdate(
      { _id: appointment._id, owner: user._id, status: "pending" },
      { $set: updateFields },
      { returnDocument: "after", runValidators: true }
    );
  } catch (err) {
    if (err?.code === 11000) {
      throw new AppointmentError(409, "This time slot was just confirmed for another booking");
    }
    throw err;
  }

  if (!updated) {
    throw new AppointmentError(409, "Appointment status changed concurrently; please refresh");
  }

  const populated = await populateAppointmentQuery(Appointment.findById(updated._id)).lean();

  await notifyAppointmentEvent({
    recipientId: appointment.buyer,
    title: "Property Visit Confirmed",
    message: `Your visit for "${appointment.property?.title || "the property"}" on ${formatVisitSlot(updated)} is confirmed!`,
    type: "appointment_confirmed",
    appointment: populated,
  });

  return populated;
};

const rejectAppointment = async ({ appointmentId, user, rejectionReason }) => {
  const { appointment, actorRole } = await loadAuthorizedAppointment(appointmentId, user);
  if (actorRole !== "owner") {
    throw new AppointmentError(403, "Only the property owner can reject this appointment");
  }
  if (!canTransition(appointment.status, "rejected", "owner")) {
    throw new AppointmentError(409, `Cannot reject an appointment with status "${appointment.status}"`);
  }
  const trimmedReason = typeof rejectionReason === "string" ? rejectionReason.trim() : "";
  if (!trimmedReason || trimmedReason.length > 500) {
    throw new AppointmentError(400, "A rejection reason (1–500 characters) is required");
  }

  const updated = await Appointment.findOneAndUpdate(
    { _id: appointment._id, owner: user._id, status: { $in: ["pending", "reschedule_requested"] } },
    {
      $set: {
        status: "rejected",
        rejectionReason: trimmedReason,
        pendingReschedule: null,
        statusBeforeReschedule: "",
      },
    },
    { returnDocument: "after", runValidators: true }
  );

  if (!updated) {
    throw new AppointmentError(409, "Appointment status changed concurrently; please refresh");
  }

  const populated = await populateAppointmentQuery(Appointment.findById(updated._id)).lean();

  await notifyAppointmentEvent({
    recipientId: appointment.buyer,
    title: "Property Visit Request Rejected",
    message: `Your visit request for "${appointment.property?.title || "the property"}" was rejected. Reason: ${trimmedReason}`,
    type: "appointment_rejected",
    appointment: populated,
  });

  return populated;
};

const cancelAppointment = async ({ appointmentId, user, cancellationReason }) => {
  const { appointment, actorRole } = await loadAuthorizedAppointment(appointmentId, user);
  if (actorRole === "admin") {
    throw new AppointmentError(403, "Admins have read-only access to appointments");
  }
  if (!canTransition(appointment.status, "cancelled", actorRole)) {
    throw new AppointmentError(409, `Cannot cancel an appointment with status "${appointment.status}"`);
  }

  const trimmedReason = typeof cancellationReason === "string" ? cancellationReason.trim() : "";
  if (!trimmedReason || trimmedReason.length > 500) {
    throw new AppointmentError(400, "A cancellation reason (1–500 characters) is required");
  }

  const updated = await Appointment.findOneAndUpdate(
    {
      _id: appointment._id,
      status: { $in: ["pending", "confirmed", "reschedule_requested"] },
    },
    {
      $set: {
        status: "cancelled",
        cancellationReason: trimmedReason,
        cancelledBy: user._id,
        cancelledAt: new Date(),
        pendingReschedule: null,
        statusBeforeReschedule: "",
      },
    },
    { returnDocument: "after", runValidators: true }
  );

  if (!updated) {
    throw new AppointmentError(409, "Appointment could not be cancelled because its status changed");
  }

  const populated = await populateAppointmentQuery(Appointment.findById(updated._id)).lean();
  const recipientId = actorRole === "buyer" ? appointment.owner : appointment.buyer;

  await notifyAppointmentEvent({
    recipientId,
    title: "Property Visit Cancelled",
    message: `Visit for "${appointment.property?.title || "the property"}" on ${formatVisitSlot(updated)} was cancelled. Reason: ${trimmedReason}`,
    type: "appointment_cancelled",
    appointment: populated,
  });

  return populated;
};

const requestReschedule = async ({
  appointmentId,
  user,
  proposedDate,
  proposedStartTime,
  reason = "",
}) => {
  const { appointment, actorRole } = await loadAuthorizedAppointment(appointmentId, user);
  if (actorRole === "admin") {
    throw new AppointmentError(403, "Admins cannot reschedule appointments");
  }
  if (!canTransition(appointment.status, "reschedule_requested", actorRole)) {
    throw new AppointmentError(
      409,
      `Cannot reschedule an appointment with status "${appointment.status}"`
    );
  }
  if (!isValidDateString(proposedDate) || !isValidTimeString(proposedStartTime)) {
    throw new AppointmentError(400, "Valid proposedDate (YYYY-MM-DD) and proposedStartTime (HH:mm) are required");
  }

  const { slot } = await assertValidSlotForBooking({
    propertyId: appointment.property._id || appointment.property,
    dateStr: proposedDate,
    startTime: proposedStartTime,
    excludeAppointmentId: appointment._id,
  });

  const overlap = await hasConfirmedOverlap({
    ownerId: appointment.owner,
    startAtUtc: slot.startAtUtc,
    endAtUtc: slot.endAtUtc,
    excludeId: appointment._id,
  });
  if (overlap) {
    throw new AppointmentError(409, "The requested reschedule slot is already reserved");
  }

  const trimmedReason = String(reason || "").trim().slice(0, 500);
  const action = actorRole === "owner" ? "proposed" : "requested";

  const statusBefore =
    appointment.status === "reschedule_requested"
      ? appointment.statusBeforeReschedule || "pending"
      : appointment.status;

  appointment.status = "reschedule_requested";
  appointment.statusBeforeReschedule = statusBefore;
  appointment.pendingReschedule = {
    proposedDate,
    proposedStartTime: slot.startTime,
    proposedEndTime: slot.endTime,
    proposedStartAtUtc: slot.startAtUtc,
    proposedEndAtUtc: slot.endAtUtc,
    requestedBy: user._id,
    requestedByRole: actorRole,
    reason: trimmedReason,
    requestedAt: new Date(),
  };
  appointment.rescheduleHistory.push({
    previousDate: appointment.appointmentDate,
    previousStartTime: appointment.startTime,
    previousEndTime: appointment.endTime,
    proposedDate,
    proposedStartTime: slot.startTime,
    proposedEndTime: slot.endTime,
    requestedBy: user._id,
    requestedByRole: actorRole,
    action,
    reason: trimmedReason,
    timestamp: new Date(),
  });

  await appointment.save();

  const populated = await populateAppointmentQuery(Appointment.findById(appointment._id)).lean();
  const recipientId = actorRole === "buyer" ? appointment.owner : appointment.buyer;

  await notifyAppointmentEvent({
    recipientId,
    title:
      actorRole === "owner"
        ? "New Visit Time Proposed"
        : "Reschedule Requested",
    message: `${user.name} ${action} a new visit time (${proposedDate} at ${slot.startTime}) for "${appointment.property?.title || "the property"}".`,
    type:
      actorRole === "owner"
        ? "appointment_reschedule_proposed"
        : "appointment_reschedule_requested",
    appointment: populated,
  });

  return populated;
};

const respondToReschedule = async ({ appointmentId, user, decision, reason = "" }) => {
  const { appointment, actorRole } = await loadAuthorizedAppointment(appointmentId, user);
  if (actorRole === "admin") {
    throw new AppointmentError(403, "Admins cannot respond to reschedule requests");
  }
  if (appointment.status !== "reschedule_requested" || !appointment.pendingReschedule) {
    throw new AppointmentError(409, "No active reschedule proposal found for this appointment");
  }
  if (String(appointment.pendingReschedule.requestedBy) === String(user._id)) {
    throw new AppointmentError(403, "You cannot accept or reject your own reschedule request");
  }
  if (!["accept", "reject"].includes(decision)) {
    throw new AppointmentError(400, "Decision must be 'accept' or 'reject'");
  }

  const prop = appointment.pendingReschedule;
  const trimmedReason = String(reason || "").trim().slice(0, 500);
  const recipientId = prop.requestedBy;

  if (decision === "accept") {
    const overlap = await hasConfirmedOverlap({
      ownerId: appointment.owner,
      startAtUtc: prop.proposedStartAtUtc,
      endAtUtc: prop.proposedEndAtUtc,
      excludeId: appointment._id,
    });
    if (overlap) {
      throw new AppointmentError(409, "The proposed slot is no longer available");
    }

    const prevDate = appointment.appointmentDate;
    const prevStart = appointment.startTime;
    const prevEnd = appointment.endTime;

    const newSlotKey = buildSlotKey(
      appointment.owner,
      prop.proposedDate,
      prop.proposedStartTime
    );

    const historyEntry = {
      previousDate: prevDate,
      previousStartTime: prevStart,
      previousEndTime: prevEnd,
      proposedDate: prop.proposedDate,
      proposedStartTime: prop.proposedStartTime,
      proposedEndTime: prop.proposedEndTime,
      requestedBy: prop.requestedBy,
      requestedByRole: prop.requestedByRole,
      action: "accepted",
      reason: trimmedReason,
      timestamp: new Date(),
    };

    try {
      const updated = await Appointment.findOneAndUpdate(
        { _id: appointment._id, status: "reschedule_requested" },
        {
          $set: {
            appointmentDate: prop.proposedDate,
            startTime: prop.proposedStartTime,
            endTime: prop.proposedEndTime,
            startAtUtc: prop.proposedStartAtUtc,
            endAtUtc: prop.proposedEndAtUtc,
            slotKey: newSlotKey,
            status: "confirmed",
            statusBeforeReschedule: "",
            pendingReschedule: null,
            reminderSentAt: null,
          },
          $push: { rescheduleHistory: historyEntry },
        },
        { returnDocument: "after", runValidators: true }
      );
      if (!updated) {
        throw new AppointmentError(409, "Appointment changed concurrently; please refresh");
      }
      const populated = await populateAppointmentQuery(Appointment.findById(updated._id)).lean();

      await notifyAppointmentEvent({
        recipientId,
        title: "Rescheduled Visit Confirmed",
        message: `Your rescheduled time (${formatVisitSlot(updated)}) for "${appointment.property?.title || "the property"}" was accepted!`,
        type: "appointment_reschedule_accepted",
        appointment: populated,
      });

      return populated;
    } catch (err) {
      if (err?.code === 11000) {
        throw new AppointmentError(409, "The proposed slot was just taken by another confirmed booking");
      }
      throw err;
    }
  }

  // Reject reschedule proposal -> restore previous status cleanly without losing history
  const restoreStatus = appointment.statusBeforeReschedule || "pending";
  const updated = await Appointment.findOneAndUpdate(
    { _id: appointment._id, status: "reschedule_requested" },
    {
      $set: {
        status: restoreStatus,
        statusBeforeReschedule: "",
        pendingReschedule: null,
      },
      $push: {
        rescheduleHistory: {
          previousDate: appointment.appointmentDate,
          previousStartTime: appointment.startTime,
          previousEndTime: appointment.endTime,
          proposedDate: prop.proposedDate,
          proposedStartTime: prop.proposedStartTime,
          proposedEndTime: prop.proposedEndTime,
          requestedBy: prop.requestedBy,
          requestedByRole: prop.requestedByRole,
          action: "rejected",
          reason: trimmedReason,
          timestamp: new Date(),
        },
      },
    },
    { returnDocument: "after", runValidators: true }
  );

  if (!updated) {
    throw new AppointmentError(409, "Appointment changed concurrently; please refresh");
  }

  const populated = await populateAppointmentQuery(Appointment.findById(updated._id)).lean();

  await notifyAppointmentEvent({
    recipientId,
    title: "Reschedule Proposal Declined",
    message: `The proposed time change for "${appointment.property?.title || "the property"}" was declined.${trimmedReason ? ` Reason: ${trimmedReason}` : ""}`,
    type: "appointment_reschedule_rejected",
    appointment: populated,
  });

  return populated;
};

const markOutcome = async ({ appointmentId, user, targetStatus, ownerNotes }) => {
  if (!["completed", "no_show"].includes(targetStatus)) {
    throw new AppointmentError(400, "Outcome must be 'completed' or 'no_show'");
  }
  const { appointment, actorRole } = await loadAuthorizedAppointment(appointmentId, user);
  if (actorRole !== "owner") {
    throw new AppointmentError(403, "Only the property owner can mark visit outcome");
  }
  if (!canTransition(appointment.status, targetStatus, "owner")) {
    throw new AppointmentError(
      409,
      `Cannot mark appointment as "${targetStatus}" from status "${appointment.status}"`
    );
  }

  const updateFields = { status: targetStatus };
  if (targetStatus === "completed") updateFields.completedAt = new Date();
  if (typeof ownerNotes === "string") updateFields.ownerNotes = ownerNotes.trim().slice(0, 500);

  const updated = await Appointment.findOneAndUpdate(
    { _id: appointment._id, owner: user._id, status: "confirmed" },
    { $set: updateFields },
    { returnDocument: "after", runValidators: true }
  );

  if (!updated) {
    throw new AppointmentError(409, "Appointment status changed concurrently; please refresh");
  }

  const populated = await populateAppointmentQuery(Appointment.findById(updated._id)).lean();

  await notifyAppointmentEvent({
    recipientId: appointment.buyer,
    title:
      targetStatus === "completed"
        ? "Property Visit Completed"
        : "Visit Marked as No-Show",
    message:
      targetStatus === "completed"
        ? `Thank you for visiting "${appointment.property?.title || "the property"}" on ${formatVisitSlot(updated)}.`
        : `Your confirmed visit for "${appointment.property?.title || "the property"}" on ${formatVisitSlot(updated)} was marked as no-show.`,
    type: targetStatus === "completed" ? "appointment_completed" : "appointment_no_show",
    appointment: populated,
  });

  return populated;
};

const getAppointmentStats = async (matchFilter) => {
  const agg = await Appointment.aggregate([
    { $match: matchFilter },
    { $group: { _id: "$status", count: { $sum: 1 } } },
  ]);
  const counts = agg.reduce((acc, row) => {
    acc[row._id] = row.count;
    return acc;
  }, {});
  const total = Object.values(counts).reduce((a, b) => a + b, 0);
  const upcoming = await Appointment.countDocuments({
    ...matchFilter,
    status: { $in: ["confirmed", "pending", "reschedule_requested"] },
    startAtUtc: { $gte: new Date() },
  });

  return {
    total,
    pending: (counts.pending || 0) + (counts.reschedule_requested || 0),
    confirmed: counts.confirmed || 0,
    upcoming,
    completed: counts.completed || 0,
    cancelled: (counts.cancelled || 0) + (counts.rejected || 0),
    noShow: counts.no_show || 0,
  };
};

module.exports = {
  AppointmentError,
  createAppointment,
  loadAuthorizedAppointment,
  populateAppointmentQuery,
  confirmAppointment,
  rejectAppointment,
  cancelAppointment,
  requestReschedule,
  respondToReschedule,
  markOutcome,
  getAppointmentStats,
  isTerminalStatus,
  zonedDateTimeToUtc,
};
