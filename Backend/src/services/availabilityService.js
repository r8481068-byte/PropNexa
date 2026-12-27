const mongoose = require("mongoose");
const OwnerAvailability = require("../models/OwnerAvailability");
const Appointment = require("../models/Appointment");
const Property = require("../models/Property");
const {
  DEFAULT_TIMEZONE,
  isValidTimeString,
  isValidDateString,
  isValidTimezone,
  timeToMinutes,
  rangesOverlap,
  zonedDateTimeToUtc,
  getDayOfWeekFromDateString,
  getTodayDateString,
  addDaysToDateString,
  generateDaySlots,
  buildDefaultWeeklySchedule,
} = require("../utils/timeSlotUtils");

class AvailabilityError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.statusCode = statusCode;
  }
}

const getOrCreateOwnerAvailability = async (ownerId) => {
  let doc = await OwnerAvailability.findOne({ owner: ownerId, property: null });
  if (!doc) {
    doc = await OwnerAvailability.create({
      owner: ownerId,
      property: null,
      timezone: DEFAULT_TIMEZONE,
      slotDurationMinutes: 30,
      minAdvanceHours: 2,
      maxAdvanceDays: 30,
      dailyLimit: 8,
      weeklySchedule: buildDefaultWeeklySchedule(),
      blockedDates: [],
    });
  }
  return doc;
};

const validateWindows = (items, label) => {
  if (!Array.isArray(items)) {
    throw new AvailabilityError(400, `${label} must be an array`);
  }
  const normalized = [];
  for (const item of items) {
    const start = String(item?.start || "").trim();
    const end = String(item?.end || "").trim();
    if (!isValidTimeString(start) || !isValidTimeString(end)) {
      throw new AvailabilityError(400, `Invalid time format in ${label} (use HH:mm)`);
    }
    const s = timeToMinutes(start);
    const e = timeToMinutes(end);
    if (s >= e) {
      throw new AvailabilityError(400, `Start time must be before end time in ${label}`);
    }
    normalized.push({ start, end, s, e });
  }
  normalized.sort((a, b) => a.s - b.s);
  for (let i = 1; i < normalized.length; i += 1) {
    if (rangesOverlap(normalized[i - 1].s, normalized[i - 1].e, normalized[i].s, normalized[i].e)) {
      throw new AvailabilityError(400, `Overlapping periods detected in ${label}`);
    }
  }
  return normalized.map(({ start, end }) => ({ start, end }));
};

const updateOwnerAvailability = async (ownerId, payload = {}) => {
  const doc = await getOrCreateOwnerAvailability(ownerId);

  if (payload.timezone !== undefined) {
    if (!isValidTimezone(payload.timezone)) {
      throw new AvailabilityError(400, "Invalid IANA timezone");
    }
    doc.timezone = payload.timezone.trim();
  }

  if (payload.slotDurationMinutes !== undefined) {
    const dur = Number(payload.slotDurationMinutes);
    if (![30, 45, 60].includes(dur)) {
      throw new AvailabilityError(400, "Slot duration must be 30, 45, or 60 minutes");
    }
    doc.slotDurationMinutes = dur;
  }

  if (payload.minAdvanceHours !== undefined) {
    const h = Number(payload.minAdvanceHours);
    if (!Number.isFinite(h) || h < 0 || h > 168) {
      throw new AvailabilityError(400, "Minimum advance hours must be between 0 and 168");
    }
    doc.minAdvanceHours = Math.floor(h);
  }

  if (payload.maxAdvanceDays !== undefined) {
    const d = Number(payload.maxAdvanceDays);
    if (!Number.isFinite(d) || d < 1 || d > 90) {
      throw new AvailabilityError(400, "Maximum advance days must be between 1 and 90");
    }
    doc.maxAdvanceDays = Math.floor(d);
  }

  if (payload.dailyLimit !== undefined) {
    const limit = Number(payload.dailyLimit);
    if (!Number.isFinite(limit) || limit < 1 || limit > 20) {
      throw new AvailabilityError(400, "Daily appointment limit must be between 1 and 20");
    }
    doc.dailyLimit = Math.floor(limit);
  }

  if (payload.weeklySchedule !== undefined) {
    if (!Array.isArray(payload.weeklySchedule) || payload.weeklySchedule.length === 0) {
      throw new AvailabilityError(400, "weeklySchedule must be a non-empty array");
    }
    const seenDays = new Set();
    const cleaned = [];
    for (const entry of payload.weeklySchedule) {
      const dayOfWeek = Number(entry?.dayOfWeek);
      if (!Number.isInteger(dayOfWeek) || dayOfWeek < 0 || dayOfWeek > 6) {
        throw new AvailabilityError(400, "dayOfWeek must be an integer between 0 and 6");
      }
      if (seenDays.has(dayOfWeek)) {
        throw new AvailabilityError(400, `Duplicate dayOfWeek ${dayOfWeek} in weeklySchedule`);
      }
      seenDays.add(dayOfWeek);
      const enabled = Boolean(entry.enabled);
      const windows = validateWindows(entry.windows || [], `day ${dayOfWeek} windows`);
      const breaks = validateWindows(entry.breaks || [], `day ${dayOfWeek} breaks`);
      cleaned.push({ dayOfWeek, enabled, windows, breaks });
    }
    // Fill missing days as disabled so schedule always has 7 entries
    for (let d = 0; d < 7; d += 1) {
      if (!seenDays.has(d)) {
        cleaned.push({ dayOfWeek: d, enabled: false, windows: [], breaks: [] });
      }
    }
    doc.weeklySchedule = cleaned.sort((a, b) => a.dayOfWeek - b.dayOfWeek);
  }

  await doc.save();
  return doc;
};

const addBlockedDate = async (ownerId, payload = {}) => {
  const doc = await getOrCreateOwnerAvailability(ownerId);
  const date = String(payload.date || "").trim();
  if (!isValidDateString(date)) {
    throw new AvailabilityError(400, "Valid date (YYYY-MM-DD) is required");
  }
  const allDay = payload.allDay !== false;
  let startTime = "";
  let endTime = "";

  if (!allDay) {
    startTime = String(payload.startTime || "").trim();
    endTime = String(payload.endTime || "").trim();
    if (!isValidTimeString(startTime) || !isValidTimeString(endTime)) {
      throw new AvailabilityError(400, "Partial block requires valid startTime and endTime (HH:mm)");
    }
    if (timeToMinutes(startTime) >= timeToMinutes(endTime)) {
      throw new AvailabilityError(400, "Block startTime must be before endTime");
    }
  }

  const duplicateAllDay = doc.blockedDates.some(
    (b) => b.date === date && b.allDay && allDay
  );
  if (duplicateAllDay) {
    throw new AvailabilityError(409, "This date is already blocked for the full day");
  }

  doc.blockedDates.push({
    date,
    reason: String(payload.reason || "Unavailable").trim().slice(0, 200),
    allDay,
    startTime,
    endTime,
  });
  await doc.save();
  return doc;
};

const removeBlockedDate = async (ownerId, blockId) => {
  if (!mongoose.isValidObjectId(blockId)) {
    throw new AvailabilityError(400, "Invalid blocked date ID");
  }
  const doc = await getOrCreateOwnerAvailability(ownerId);
  const beforeLen = doc.blockedDates.length;
  doc.blockedDates = doc.blockedDates.filter((b) => String(b._id) !== String(blockId));
  if (doc.blockedDates.length === beforeLen) {
    throw new AvailabilityError(404, "Blocked date entry not found");
  }
  await doc.save();
  return doc;
};

/**
 * Computes bookable and unavailable slots for a specific approved property & date.
 * Never exposes private buyer details or other owners' schedules.
 */
const getAvailableSlotsForProperty = async (propertyId, dateStr, { excludeAppointmentId = null } = {}) => {
  if (!mongoose.isValidObjectId(propertyId)) {
    throw new AvailabilityError(400, "Invalid property ID");
  }
  if (!isValidDateString(dateStr)) {
    throw new AvailabilityError(400, "Valid date (YYYY-MM-DD) is required");
  }

  const property = await Property.findOne({
    _id: propertyId,
    status: "approved",
    isRemoved: { $ne: true },
  })
    .select("_id owner title status")
    .lean();

  if (!property) {
    throw new AvailabilityError(404, "Approved property not found or unavailable for visits");
  }

  const availability = await getOrCreateOwnerAvailability(property.owner);
  const timezone = availability.timezone || DEFAULT_TIMEZONE;
  const todayStr = getTodayDateString(timezone);
  const maxDateStr = addDaysToDateString(todayStr, availability.maxAdvanceDays || 30);

  if (dateStr < todayStr) {
    return {
      date: dateStr,
      timezone,
      slotDurationMinutes: availability.slotDurationMinutes,
      dailyLimitReached: false,
      isBlockedDate: false,
      reason: "Cannot book a date in the past",
      slots: [],
      availableDatesSummary: [],
    };
  }

  if (dateStr > maxDateStr) {
    return {
      date: dateStr,
      timezone,
      slotDurationMinutes: availability.slotDurationMinutes,
      dailyLimitReached: false,
      isBlockedDate: false,
      reason: `Visits can only be booked up to ${availability.maxAdvanceDays} days in advance`,
      slots: [],
    };
  }

  const dayOfWeek = getDayOfWeekFromDateString(dateStr);
  const dayConfig = (availability.weeklySchedule || []).find(
    (d) => d.dayOfWeek === dayOfWeek
  );
  const blockedEntries = (availability.blockedDates || []).filter(
    (b) => b.date === dateStr
  );

  if (!dayConfig || !dayConfig.enabled) {
    return {
      date: dateStr,
      timezone,
      slotDurationMinutes: availability.slotDurationMinutes,
      dailyLimitReached: false,
      isBlockedDate: false,
      reason: "Owner is unavailable on this weekday",
      slots: [],
    };
  }

  if (blockedEntries.some((b) => b.allDay)) {
    return {
      date: dateStr,
      timezone,
      slotDurationMinutes: availability.slotDurationMinutes,
      dailyLimitReached: false,
      isBlockedDate: true,
      reason: blockedEntries.find((b) => b.allDay)?.reason || "Date is blocked",
      slots: [],
    };
  }

  const rawSlots = generateDaySlots({
    windows: dayConfig.windows,
    breaks: dayConfig.breaks,
    slotDurationMinutes: availability.slotDurationMinutes,
    blockedEntries,
  });

  // Load confirmed appointments for this owner on this date (never return buyer PII)
  const confirmedQuery = {
    owner: property.owner,
    appointmentDate: dateStr,
    status: "confirmed",
  };
  if (excludeAppointmentId && mongoose.isValidObjectId(excludeAppointmentId)) {
    confirmedQuery._id = { $ne: excludeAppointmentId };
  }

  const confirmedAppointments = await Appointment.find(confirmedQuery)
    .select("startAtUtc endAtUtc startTime endTime")
    .lean();

  const dailyLimitReached = confirmedAppointments.length >= (availability.dailyLimit || 8);
  const minBookingMs = Date.now() + (availability.minAdvanceHours || 0) * 3600 * 1000;

  const slots = rawSlots.map((slot) => {
    const startAtUtc = zonedDateTimeToUtc(dateStr, slot.startTime, timezone);
    const endAtUtc = zonedDateTimeToUtc(dateStr, slot.endTime, timezone);
    const tooSoon = !startAtUtc || startAtUtc.getTime() < minBookingMs;
    const isBooked = confirmedAppointments.some((appt) =>
      rangesOverlap(
        startAtUtc.getTime(),
        endAtUtc.getTime(),
        new Date(appt.startAtUtc).getTime(),
        new Date(appt.endAtUtc).getTime()
      )
    );

    let unavailableReason = null;
    if (dailyLimitReached) unavailableReason = "Daily limit reached";
    else if (isBooked) unavailableReason = "Already booked";
    else if (tooSoon) unavailableReason = "Within minimum advance notice";

    return {
      startTime: slot.startTime,
      endTime: slot.endTime,
      startAtUtc,
      endAtUtc,
      available: !unavailableReason,
      unavailableReason,
    };
  });

  return {
    date: dateStr,
    timezone,
    slotDurationMinutes: availability.slotDurationMinutes,
    minAdvanceHours: availability.minAdvanceHours,
    maxAdvanceDays: availability.maxAdvanceDays,
    dailyLimit: availability.dailyLimit,
    dailyLimitReached,
    isBlockedDate: false,
    slots,
  };
};

/**
 * Returns quick bookable-day summary for the next N days (default 14) for a property.
 */
const getBookableDatesSummary = async (propertyId, days = 14) => {
  if (!mongoose.isValidObjectId(propertyId)) {
    throw new AvailabilityError(400, "Invalid property ID");
  }
  const property = await Property.findOne({
    _id: propertyId,
    status: "approved",
    isRemoved: { $ne: true },
  })
    .select("_id owner")
    .lean();

  if (!property) {
    throw new AvailabilityError(404, "Approved property not found");
  }

  const availability = await getOrCreateOwnerAvailability(property.owner);
  const timezone = availability.timezone || DEFAULT_TIMEZONE;
  const todayStr = getTodayDateString(timezone);
  const horizon = Math.min(Number(days) || 14, availability.maxAdvanceDays || 30);

  const dates = [];
  for (let i = 0; i <= horizon; i += 1) {
    const dStr = addDaysToDateString(todayStr, i);
    const dayOfWeek = getDayOfWeekFromDateString(dStr);
    const dayConfig = (availability.weeklySchedule || []).find(
      (d) => d.dayOfWeek === dayOfWeek
    );
    const isBlockedAllDay = (availability.blockedDates || []).some(
      (b) => b.date === dStr && b.allDay
    );
    dates.push({
      date: dStr,
      dayOfWeek,
      enabled: Boolean(dayConfig?.enabled && (dayConfig.windows || []).length > 0 && !isBlockedAllDay),
      isBlocked: isBlockedAllDay,
    });
  }

  return {
    timezone,
    slotDurationMinutes: availability.slotDurationMinutes,
    minAdvanceHours: availability.minAdvanceHours,
    maxAdvanceDays: availability.maxAdvanceDays,
    dates,
  };
};

module.exports = {
  AvailabilityError,
  getOrCreateOwnerAvailability,
  updateOwnerAvailability,
  addBlockedDate,
  removeBlockedDate,
  getAvailableSlotsForProperty,
  getBookableDatesSummary,
};
