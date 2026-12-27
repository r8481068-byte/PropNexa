const {
  AvailabilityError,
  getOrCreateOwnerAvailability,
  updateOwnerAvailability,
  addBlockedDate,
  removeBlockedDate,
  getAvailableSlotsForProperty,
  getBookableDatesSummary,
} = require("../services/availabilityService");

const handleErr = (res, error, fallback) => {
  if (error instanceof AvailabilityError) {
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

// GET /api/availability/me (Owner only)
const getMyAvailability = async (req, res) => {
  try {
    const availability = await getOrCreateOwnerAvailability(req.user._id);
    return res.status(200).json({
      success: true,
      availability,
    });
  } catch (error) {
    return handleErr(res, error, "Failed to fetch availability");
  }
};

// PUT /api/availability/me (Owner only)
const saveMyAvailability = async (req, res) => {
  try {
    const availability = await updateOwnerAvailability(req.user._id, req.body || {});
    return res.status(200).json({
      success: true,
      message: "Availability updated successfully",
      availability,
    });
  } catch (error) {
    return handleErr(res, error, "Failed to update availability");
  }
};

// POST /api/availability/me/blocked-dates (Owner only)
const createBlockedDate = async (req, res) => {
  try {
    const availability = await addBlockedDate(req.user._id, req.body || {});
    return res.status(201).json({
      success: true,
      message: "Blocked date added successfully",
      availability,
    });
  } catch (error) {
    return handleErr(res, error, "Failed to add blocked date");
  }
};

// DELETE /api/availability/me/blocked-dates/:blockId (Owner only)
const deleteBlockedDate = async (req, res) => {
  try {
    const availability = await removeBlockedDate(req.user._id, req.params.blockId);
    return res.status(200).json({
      success: true,
      message: "Blocked date removed successfully",
      availability,
    });
  } catch (error) {
    return handleErr(res, error, "Failed to remove blocked date");
  }
};

// GET /api/availability/property/:propertyId/dates (Public for approved properties)
const getPropertyBookableDates = async (req, res) => {
  try {
    const days = Math.min(60, Math.max(1, parseInt(req.query.days, 10) || 14));
    const summary = await getBookableDatesSummary(req.params.propertyId, days);
    return res.status(200).json({
      success: true,
      ...summary,
    });
  } catch (error) {
    return handleErr(res, error, "Failed to fetch bookable dates");
  }
};

// GET /api/availability/property/:propertyId/slots?date=YYYY-MM-DD (Public for approved properties)
const getPropertySlots = async (req, res) => {
  try {
    const dateStr = String(req.query.date || "").trim();
    const excludeAppointmentId = req.query.excludeAppointmentId || null;
    const data = await getAvailableSlotsForProperty(req.params.propertyId, dateStr, {
      excludeAppointmentId,
    });
    return res.status(200).json({
      success: true,
      ...data,
    });
  } catch (error) {
    return handleErr(res, error, "Failed to fetch available slots");
  }
};

module.exports = {
  getMyAvailability,
  saveMyAvailability,
  createBlockedDate,
  deleteBlockedDate,
  getPropertyBookableDates,
  getPropertySlots,
};
