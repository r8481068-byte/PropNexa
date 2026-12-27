const Appointment = require("../models/Appointment");
const { notifyAppointmentEvent, formatVisitSlot } = require("./appointmentNotificationService");

let startupTimeoutHandle = null;
let intervalHandle = null;
const REMINDER_INTERVAL_MS = 15 * 60 * 1000; // Check every 15 minutes
const REMINDER_WINDOW_MS = 24 * 60 * 60 * 1000; // Confirmed visits within the next 24 hours

/**
 * Idempotent reminder sweep.
 * Uses atomic `reminderSentAt: null` update so duplicate reminders are impossible.
 */
const runUpcomingRemindersSweep = async () => {
  try {
    const now = new Date();
    const horizon = new Date(now.getTime() + REMINDER_WINDOW_MS);

    const dueAppointments = await Appointment.find({
      status: "confirmed",
      reminderSentAt: null,
      startAtUtc: { $gte: now, $lte: horizon },
    })
      .select("_id buyer owner property appointmentDate startTime endTime status conversation")
      .populate("property", "title")
      .limit(100)
      .lean();

    for (const appt of dueAppointments) {
      const claimed = await Appointment.findOneAndUpdate(
        { _id: appt._id, status: "confirmed", reminderSentAt: null },
        { $set: { reminderSentAt: new Date() } },
        { returnDocument: "after" }
      );
      if (!claimed) continue;

      const slotText = formatVisitSlot(appt);
      const titleText = appt.property?.title || "the property";

      await Promise.allSettled([
        notifyAppointmentEvent({
          recipientId: appt.buyer,
          title: "Upcoming Visit Reminder",
          message: `Reminder: Your confirmed visit for "${titleText}" is scheduled for ${slotText}.`,
          type: "appointment_reminder",
          appointment: appt,
          propertyTitle: titleText,
        }),
        notifyAppointmentEvent({
          recipientId: appt.owner,
          title: "Upcoming Visit Reminder",
          message: `Reminder: You have a confirmed visit for "${titleText}" on ${slotText}.`,
          type: "appointment_reminder",
          appointment: appt,
          propertyTitle: titleText,
        }),
      ]);
    }
  } catch (error) {
    console.error("Appointment Reminder Sweep Error:", error.message);
  }
};

const startReminderScheduler = () => {
  if (intervalHandle) return intervalHandle;
  // Kick off once after a brief startup delay, then every 15 minutes
  startupTimeoutHandle = setTimeout(runUpcomingRemindersSweep, 15000);
  if (typeof startupTimeoutHandle.unref === "function") startupTimeoutHandle.unref();
  intervalHandle = setInterval(runUpcomingRemindersSweep, REMINDER_INTERVAL_MS);
  if (typeof intervalHandle.unref === "function") intervalHandle.unref();
  return intervalHandle;
};

const stopReminderScheduler = () => {
  if (startupTimeoutHandle) {
    clearTimeout(startupTimeoutHandle);
    startupTimeoutHandle = null;
  }
  if (intervalHandle) {
    clearInterval(intervalHandle);
    intervalHandle = null;
  }
};

module.exports = {
  runUpcomingRemindersSweep,
  startReminderScheduler,
  stopReminderScheduler,
};
