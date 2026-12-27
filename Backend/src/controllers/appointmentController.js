const mongoose = require("mongoose");
const Appointment = require("../models/Appointment");
const Property = require("../models/Property");
const User = require("../models/User");
const { APPOINTMENT_STATUSES } = require("../utils/appointmentStatus");
const {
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
} = require("../services/appointmentService");

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const handleErr = (res, error, fallback) => {
  if (error instanceof AppointmentError) {
    return res.status(error.statusCode).json({
      success: false,
      message: error.message,
    });
  }
  console.error(fallback, error.message);
  return res.status(500).json({
    success: false,
    message: fallback,
  });
};

const buildListFilter = async (baseFilter, query = {}) => {
  const filter = { ...baseFilter };

  const statusParam = String(query.status || "").trim();
  if (statusParam === "upcoming") {
    filter.status = { $in: ["confirmed", "pending", "reschedule_requested"] };
    filter.startAtUtc = { $gte: new Date() };
  } else if (statusParam === "pending_group") {
    filter.status = { $in: ["pending", "reschedule_requested"] };
  } else if (statusParam === "cancelled_group") {
    filter.status = { $in: ["cancelled", "rejected"] };
  } else if (APPOINTMENT_STATUSES.includes(statusParam)) {
    filter.status = statusParam;
  }

  if (query.date && /^\d{4}-\d{2}-\d{2}$/.test(String(query.date).trim())) {
    filter.appointmentDate = String(query.date).trim();
  }

  if (
    query.startDate &&
    query.endDate &&
    /^\d{4}-\d{2}-\d{2}$/.test(query.startDate) &&
    /^\d{4}-\d{2}-\d{2}$/.test(query.endDate)
  ) {
    filter.appointmentDate = { $gte: query.startDate, $lte: query.endDate };
  }

  if (query.propertyId && mongoose.isValidObjectId(query.propertyId)) {
    filter.property = new mongoose.Types.ObjectId(query.propertyId);
  }

  const search = typeof query.search === "string" ? query.search.trim().slice(0, 80) : "";
  if (search) {
    const rx = new RegExp(escapeRegex(search), "i");
    const [matchedProps, matchedUsers] = await Promise.all([
      Property.find({ $or: [{ title: rx }, { city: rx }] }).select("_id").lean(),
      User.find({ $or: [{ name: rx }, { email: rx }] }).select("_id").lean(),
    ]);
    const orClauses = [{ buyerMessage: rx }];
    if (matchedProps.length) {
      orClauses.push({ property: { $in: matchedProps.map((p) => p._id) } });
    }
    if (matchedUsers.length) {
      const uids = matchedUsers.map((u) => u._id);
      orClauses.push({ buyer: { $in: uids } }, { owner: { $in: uids } });
    }
    filter.$or = orClauses;
  }

  return filter;
};

const listAppointments = async (req, res, baseFilter) => {
  const page = Math.max(1, parseInt(req.query.page, 10) || 1);
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit, 10) || 12));
  const skip = (page - 1) * limit;
  const sortParam = req.query.sort === "date_asc" ? { startAtUtc: 1 } : req.query.sort === "date_desc" ? { startAtUtc: -1 } : { createdAt: -1 };

  const filter = await buildListFilter(baseFilter, req.query);

  const [appointments, totalItems, stats] = await Promise.all([
    populateAppointmentQuery(
      Appointment.find(filter).sort(sortParam).skip(skip).limit(limit)
    ).lean(),
    Appointment.countDocuments(filter),
    getAppointmentStats(baseFilter),
  ]);

  return res.status(200).json({
    success: true,
    appointments,
    stats,
    pagination: {
      currentPage: page,
      totalPages: Math.ceil(totalItems / limit),
      totalItems,
      limit,
      hasNextPage: page * limit < totalItems,
      hasPrevPage: page > 1,
    },
  });
};

// POST /api/appointments (Buyer only)
const bookAppointment = async (req, res) => {
  try {
    const appointment = await createAppointment({
      buyer: req.user,
      payload: req.body || {},
    });
    return res.status(201).json({
      success: true,
      message: "Visit request submitted successfully. Waiting for owner confirmation.",
      appointment,
    });
  } catch (error) {
    return handleErr(res, error, "Failed to book property visit");
  }
};

// GET /api/appointments/my (Buyer only)
const getMyAppointments = async (req, res) => {
  try {
    return await listAppointments(req, res, { buyer: req.user._id });
  } catch (error) {
    return handleErr(res, error, "Failed to fetch your appointments");
  }
};

// GET /api/appointments/owner (Owner only)
const getOwnerAppointments = async (req, res) => {
  try {
    return await listAppointments(req, res, { owner: req.user._id });
  } catch (error) {
    return handleErr(res, error, "Failed to fetch owner appointments");
  }
};

// GET /api/appointments/admin (Admin only, strictly read-only)
const getAdminAppointments = async (req, res) => {
  try {
    return await listAppointments(req, res, {});
  } catch (error) {
    return handleErr(res, error, "Failed to fetch platform appointments");
  }
};

// GET /api/appointments/:id (Buyer/Owner participant or Admin read-only)
const getAppointmentById = async (req, res) => {
  try {
    const { appointment } = await loadAuthorizedAppointment(req.params.id, req.user);
    const populated = await populateAppointmentQuery(
      Appointment.findById(appointment._id)
    ).lean();
    return res.status(200).json({
      success: true,
      appointment: populated,
    });
  } catch (error) {
    return handleErr(res, error, "Failed to fetch appointment details");
  }
};

// PATCH /api/appointments/:id/confirm (Owner only)
const acceptAppointment = async (req, res) => {
  try {
    const appointment = await confirmAppointment({
      appointmentId: req.params.id,
      user: req.user,
      ownerNotes: req.body?.ownerNotes,
    });
    return res.status(200).json({
      success: true,
      message: "Appointment confirmed successfully",
      appointment,
    });
  } catch (error) {
    return handleErr(res, error, "Failed to confirm appointment");
  }
};

// PATCH /api/appointments/:id/reject (Owner only)
const declineAppointment = async (req, res) => {
  try {
    const appointment = await rejectAppointment({
      appointmentId: req.params.id,
      user: req.user,
      rejectionReason: req.body?.rejectionReason,
    });
    return res.status(200).json({
      success: true,
      message: "Appointment rejected",
      appointment,
    });
  } catch (error) {
    return handleErr(res, error, "Failed to reject appointment");
  }
};

// PATCH /api/appointments/:id/cancel (Buyer or Owner participant)
const cancelBooking = async (req, res) => {
  try {
    const appointment = await cancelAppointment({
      appointmentId: req.params.id,
      user: req.user,
      cancellationReason: req.body?.cancellationReason,
    });
    return res.status(200).json({
      success: true,
      message: "Appointment cancelled successfully",
      appointment,
    });
  } catch (error) {
    return handleErr(res, error, "Failed to cancel appointment");
  }
};

// PATCH /api/appointments/:id/reschedule (Buyer or Owner participant)
const submitReschedule = async (req, res) => {
  try {
    const appointment = await requestReschedule({
      appointmentId: req.params.id,
      user: req.user,
      proposedDate: req.body?.proposedDate,
      proposedStartTime: req.body?.proposedStartTime,
      reason: req.body?.reason,
    });
    return res.status(200).json({
      success: true,
      message: "Reschedule request sent successfully",
      appointment,
    });
  } catch (error) {
    return handleErr(res, error, "Failed to request reschedule");
  }
};

// PATCH /api/appointments/:id/reschedule/respond (Other participant only)
const handleRescheduleResponse = async (req, res) => {
  try {
    const appointment = await respondToReschedule({
      appointmentId: req.params.id,
      user: req.user,
      decision: req.body?.decision,
      reason: req.body?.reason,
    });
    return res.status(200).json({
      success: true,
      message:
        req.body?.decision === "accept"
          ? "Reschedule accepted and appointment confirmed"
          : "Reschedule proposal declined",
      appointment,
    });
  } catch (error) {
    return handleErr(res, error, "Failed to respond to reschedule");
  }
};

// PATCH /api/appointments/:id/outcome (Owner only: completed | no_show)
const updateAppointmentOutcome = async (req, res) => {
  try {
    const appointment = await markOutcome({
      appointmentId: req.params.id,
      user: req.user,
      targetStatus: req.body?.status,
      ownerNotes: req.body?.ownerNotes,
    });
    return res.status(200).json({
      success: true,
      message: `Appointment marked as ${req.body?.status}`,
      appointment,
    });
  } catch (error) {
    return handleErr(res, error, "Failed to update appointment outcome");
  }
};

module.exports = {
  bookAppointment,
  getMyAppointments,
  getOwnerAppointments,
  getAdminAppointments,
  getAppointmentById,
  acceptAppointment,
  declineAppointment,
  cancelBooking,
  submitReschedule,
  handleRescheduleResponse,
  updateAppointmentOutcome,
};
