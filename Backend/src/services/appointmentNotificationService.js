const { createAndEmitNotification } = require("./notificationService");
const { formatTime12h } = require("../utils/timeSlotUtils");

const formatVisitSlot = (appointment) =>
  `${appointment.appointmentDate} at ${formatTime12h(appointment.startTime)}`;

const notifyAppointmentEvent = async ({
  recipientId,
  title,
  message,
  type,
  appointment,
  propertyTitle = "",
  extraMetadata = {},
}) => {
  if (!recipientId || !appointment) return null;

  return createAndEmitNotification({
    userId: recipientId,
    title,
    message,
    type,
    category: "appointments",
    relatedProperty: appointment.property?._id || appointment.property || null,
    relatedAppointment: appointment._id,
    relatedConversation:
      appointment.conversation?._id || appointment.conversation || null,
    metadata: {
      appointmentId: String(appointment._id),
      appointmentDate: appointment.appointmentDate,
      startTime: appointment.startTime,
      endTime: appointment.endTime,
      status: appointment.status,
      propertyTitle: propertyTitle || appointment.property?.title || "",
      slotLabel: formatVisitSlot(appointment),
      ...extraMetadata,
    },
  });
};

module.exports = {
  notifyAppointmentEvent,
  formatVisitSlot,
};
