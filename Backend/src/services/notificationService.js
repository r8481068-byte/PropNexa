const mongoose = require("mongoose");
const Notification = require("../models/Notification");
const User = require("../models/User");
const { emitToUser } = require("./socketService");

const DEFAULT_NOTIFICATION_PREFERENCES = {
  inquiry: true,
  chat: true,
  propertyApproval: true,
  propertyRejection: true,
  adminUpdates: true,
  appointments: true,
};

const normalizeNotificationPreferences = (raw = {}) => ({
  inquiry: raw.inquiry !== false,
  chat: raw.chat !== false,
  propertyApproval: raw.propertyApproval !== false,
  propertyRejection: raw.propertyRejection !== false,
  adminUpdates: raw.adminUpdates !== false,
  appointments: raw.appointments !== false,
  updatedAt: raw.updatedAt || null,
});

const getUnreadNotificationCount = async (userId) => {
  if (!userId || !mongoose.isValidObjectId(userId)) return 0;
  return Notification.countDocuments({ user: userId, isRead: false });
};

/**
 * Persists a notification in MongoDB FIRST (respecting user preferences),
 * then emits real-time Socket.IO events. Completely non-blocking on failure.
 */
const createAndEmitNotification = async ({
  userId,
  title,
  message,
  type,
  category,
  relatedProperty = null,
  relatedInquiry = null,
  relatedConversation = null,
  relatedAppointment = null,
  metadata = {},
}) => {
  try {
    if (!userId || !mongoose.isValidObjectId(userId)) return null;

    // Respect user notification preference for this category
    const recipient = await User.findById(userId)
      .select("notificationPreferences")
      .lean();

    if (!recipient) return null;

    const prefs = normalizeNotificationPreferences(
      recipient.notificationPreferences || {}
    );

    if (category && prefs[category] === false) {
      return null;
    }

    const notification = await Notification.create({
      user: userId,
      title: String(title || "Notification").trim().slice(0, 140),
      message: String(message || "").trim().slice(0, 500),
      type,
      category,
      relatedProperty:
        relatedProperty && mongoose.isValidObjectId(relatedProperty)
          ? relatedProperty
          : null,
      relatedInquiry:
        relatedInquiry && mongoose.isValidObjectId(relatedInquiry)
          ? relatedInquiry
          : null,
      relatedConversation:
        relatedConversation && mongoose.isValidObjectId(relatedConversation)
          ? relatedConversation
          : null,
      relatedAppointment:
        relatedAppointment && mongoose.isValidObjectId(relatedAppointment)
          ? relatedAppointment
          : null,
      metadata: metadata && typeof metadata === "object" ? metadata : {},
      isRead: false,
      readAt: null,
    });

    const populated = await Notification.findById(notification._id)
      .populate("relatedProperty", "title city images price listingType")
      .lean();

    const unreadCount = await getUnreadNotificationCount(userId);

    emitToUser(String(userId), "notification:new", {
      notification: populated,
      unreadCount,
    });
    emitToUser(String(userId), "notification:count", { unreadCount });

    return populated;
  } catch (error) {
    console.error("Notification Create/Emit Error:", error.message);
    return null;
  }
};

module.exports = {
  DEFAULT_NOTIFICATION_PREFERENCES,
  normalizeNotificationPreferences,
  getUnreadNotificationCount,
  createAndEmitNotification,
};
