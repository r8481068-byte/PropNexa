const DEFAULT_TIMEZONE = "Asia/Kolkata";
const TIME_RE = /^([01]\d|2[0-3]):([0-5]\d)$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

const isValidTimeString = (val) => typeof val === "string" && TIME_RE.test(val);

const isValidDateString = (val) => {
  if (typeof val !== "string" || !DATE_RE.test(val)) return false;
  const [y, m, d] = val.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
};

const isValidTimezone = (tz) => {
  if (typeof tz !== "string" || !tz.trim()) return false;
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz.trim() });
    return true;
  } catch {
    return false;
  }
};

const timeToMinutes = (hhmm) => {
  const [h, m] = String(hhmm).split(":").map(Number);
  return h * 60 + m;
};

const minutesToTime = (totalMins) => {
  const h = Math.floor(totalMins / 60);
  const m = totalMins % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
};

const rangesOverlap = (aStart, aEnd, bStart, bEnd) =>
  aStart < bEnd && aEnd > bStart;

/**
 * Extracts wall-clock parts for a given UTC instant inside `timeZone`.
 */
const getWallParts = (utcDate, timeZone = DEFAULT_TIMEZONE) => {
  const formatter = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false,
  });
  const parts = {};
  for (const p of formatter.formatToParts(utcDate)) {
    if (p.type !== "literal") parts[p.type] = p.value;
  }
  const hour = parts.hour === "24" ? "00" : parts.hour;
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(hour),
    minute: Number(parts.minute),
    second: Number(parts.second),
  };
};

/**
 * Converts a local wall-clock date ("YYYY-MM-DD") + time ("HH:mm") in IANA `timeZone`
 * into an exact UTC Date (handles DST transitions accurately via two-pass offset refinement).
 */
const zonedDateTimeToUtc = (
  dateStr,
  timeStr,
  timeZone = DEFAULT_TIMEZONE
) => {
  if (!isValidDateString(dateStr) || !isValidTimeString(timeStr)) {
    return null;
  }
  const tz = isValidTimezone(timeZone) ? timeZone : DEFAULT_TIMEZONE;
  const [y, m, d] = dateStr.split("-").map(Number);
  const [hh, mm] = timeStr.split(":").map(Number);

  const intendedUtcGuess = Date.UTC(y, m - 1, d, hh, mm, 0);

  const computeOffsetMs = (candidateMs) => {
    const p = getWallParts(new Date(candidateMs), tz);
    const asUtc = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
    return asUtc - candidateMs;
  };

  // Two passes handle DST boundaries cleanly
  const offset1 = computeOffsetMs(intendedUtcGuess);
  const pass1 = intendedUtcGuess - offset1;
  const offset2 = computeOffsetMs(pass1);
  return new Date(intendedUtcGuess - offset2);
};

/**
 * Returns day-of-week (0=Sun..6=Sat) for a "YYYY-MM-DD" calendar date.
 */
const getDayOfWeekFromDateString = (dateStr) => {
  const [y, m, d] = dateStr.split("-").map(Number);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
};

/**
 * Returns today's "YYYY-MM-DD" in the given timezone.
 */
const getTodayDateString = (timeZone = DEFAULT_TIMEZONE) => {
  const p = getWallParts(new Date(), timeZone);
  return `${String(p.year).padStart(4, "0")}-${String(p.month).padStart(2, "0")}-${String(p.day).padStart(2, "0")}`;
};

/**
 * Adds N calendar days to a "YYYY-MM-DD" date string safely in UTC calendar arithmetic.
 */
const addDaysToDateString = (dateStr, days) => {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
};

/**
 * Generates candidate time slots for a single day given weekly windows, breaks, and duration.
 */
const generateDaySlots = ({
  windows = [],
  breaks = [],
  slotDurationMinutes = 30,
  blockedEntries = [],
}) => {
  if (blockedEntries.some((b) => b.allDay)) return [];

  const duration = Number(slotDurationMinutes) || 30;
  const blockedRanges = blockedEntries
    .filter((b) => !b.allDay && isValidTimeString(b.startTime) && isValidTimeString(b.endTime))
    .map((b) => [timeToMinutes(b.startTime), timeToMinutes(b.endTime)]);

  const breakRanges = (breaks || [])
    .filter((b) => isValidTimeString(b.start) && isValidTimeString(b.end))
    .map((b) => [timeToMinutes(b.start), timeToMinutes(b.end)]);

  const slots = [];
  const seen = new Set();

  for (const win of windows || []) {
    if (!isValidTimeString(win.start) || !isValidTimeString(win.end)) continue;
    const wStart = timeToMinutes(win.start);
    const wEnd = timeToMinutes(win.end);
    for (let cursor = wStart; cursor + duration <= wEnd; cursor += duration) {
      const slotEnd = cursor + duration;
      const inBreak = breakRanges.some(([bs, be]) => rangesOverlap(cursor, slotEnd, bs, be));
      const inBlocked = blockedRanges.some(([bs, be]) => rangesOverlap(cursor, slotEnd, bs, be));
      if (inBreak || inBlocked) continue;

      const startTime = minutesToTime(cursor);
      const endTime = minutesToTime(slotEnd);
      if (seen.has(startTime)) continue;
      seen.add(startTime);
      slots.push({ startTime, endTime, startMinutes: cursor, endMinutes: slotEnd });
    }
  }

  return slots.sort((a, b) => a.startMinutes - b.startMinutes);
};

const formatTime12h = (hhmm) => {
  if (!isValidTimeString(hhmm)) return hhmm || "";
  const [h, m] = hhmm.split(":").map(Number);
  const suffix = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, "0")} ${suffix}`;
};

const buildDefaultWeeklySchedule = () =>
  Array.from({ length: 7 }, (_, dayOfWeek) => ({
    dayOfWeek,
    // Default Mon–Sat 10:00–13:00 & 14:00–18:00; Sunday unavailable
    enabled: dayOfWeek !== 0,
    windows:
      dayOfWeek === 0
        ? []
        : [
            { start: "10:00", end: "13:00" },
            { start: "14:00", end: "18:00" },
          ],
    breaks: [],
  }));

module.exports = {
  DEFAULT_TIMEZONE,
  isValidTimeString,
  isValidDateString,
  isValidTimezone,
  timeToMinutes,
  minutesToTime,
  rangesOverlap,
  zonedDateTimeToUtc,
  getDayOfWeekFromDateString,
  getTodayDateString,
  addDaysToDateString,
  generateDaySlots,
  formatTime12h,
  buildDefaultWeeklySchedule,
};
