const mongoose = require("mongoose");
const Notification = require("../models/Notification");
const { NOTIFICATION_CATEGORIES } = require("../models/Notification");
const User = require("../models/User");
const {
  normalizeNotificationPreferences,
  getUnreadNotificationCount,
} = require("../services/notificationService");
const { emitToUser } = require("../services/socketService");

const ALLOWED_PREF_KEYS = [
  "inquiry",
  "chat",
  "propertyApproval",
  "propertyRejection",
  "adminUpdates",
  "appointments",
];

// @desc    Get logged-in user's notifications (paginated, filterable)
// @route   GET /api/notifications
// @access  Private
const getNotifications = async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const skip = (page - 1) * limit;

    const filter = { user: req.user._id };

    if (req.query.isRead === "true") filter.isRead = true;
    if (req.query.isRead === "false") filter.isRead = false;

    if (
      req.query.category &&
      NOTIFICATION_CATEGORIES.includes(req.query.category)
    ) {
      filter.category = req.query.category;
    }

    const [notifications, totalItems, unreadCount] = await Promise.all([
      Notification.find(filter)
        .populate("relatedProperty", "title city images price listingType")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Notification.countDocuments(filter),
      getUnreadNotificationCount(req.user._id),
    ]);

    return res.status(200).json({
      success: true,
      notifications,
      unreadCount,
      pagination: {
        currentPage: page,
        totalPages: Math.ceil(totalItems / limit),
        totalItems,
        limit,
        hasNextPage: page * limit < totalItems,
        hasPrevPage: page > 1,
      },
    });
  } catch (error) {
    console.error("Get Notifications Error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch notifications",
    });
  }
};

// @desc    Get unread notification count
// @route   GET /api/notifications/unread-count
// @access  Private
const getUnreadCount = async (req, res) => {
  try {
    const unreadCount = await getUnreadNotificationCount(req.user._id);
    return res.status(200).json({
      success: true,
      unreadCount,
    });
  } catch (error) {
    console.error("Get Unread Count Error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch unread count",
    });
  }
};

// @desc    Mark a single notification as read
// @route   PATCH /api/notifications/:id/read
// @access  Private
const markNotificationRead = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid notification ID",
      });
    }

    const notification = await Notification.findOneAndUpdate(
      { _id: id, user: req.user._id },
      { $set: { isRead: true, readAt: new Date() } },
      { returnDocument: "after" }
    ).lean();

    if (!notification) {
      return res.status(404).json({
        success: false,
        message: "Notification not found",
      });
    }

    const unreadCount = await getUnreadNotificationCount(req.user._id);
    emitToUser(String(req.user._id), "notification:read", {
      notificationId: String(notification._id),
      unreadCount,
    });
    emitToUser(String(req.user._id), "notification:count", { unreadCount });

    return res.status(200).json({
      success: true,
      message: "Notification marked as read",
      notification,
      unreadCount,
    });
  } catch (error) {
    console.error("Mark Notification Read Error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to mark notification as read",
    });
  }
};

// @desc    Mark all notifications as read
// @route   PATCH /api/notifications/read-all
// @access  Private
const markAllNotificationsRead = async (req, res) => {
  try {
    const result = await Notification.updateMany(
      { user: req.user._id, isRead: false },
      { $set: { isRead: true, readAt: new Date() } }
    );

    emitToUser(String(req.user._id), "notification:read-all", {
      unreadCount: 0,
    });
    emitToUser(String(req.user._id), "notification:count", { unreadCount: 0 });

    return res.status(200).json({
      success: true,
      message: "All notifications marked as read",
      updatedCount: result.modifiedCount,
      unreadCount: 0,
    });
  } catch (error) {
    console.error("Mark All Notifications Read Error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to mark notifications as read",
    });
  }
};

// @desc    Delete a single notification
// @route   DELETE /api/notifications/:id
// @access  Private
const deleteNotification = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid notification ID",
      });
    }

    const deleted = await Notification.findOneAndDelete({
      _id: id,
      user: req.user._id,
    });

    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: "Notification not found",
      });
    }

    const unreadCount = await getUnreadNotificationCount(req.user._id);
    emitToUser(String(req.user._id), "notification:count", { unreadCount });

    return res.status(200).json({
      success: true,
      message: "Notification deleted",
      unreadCount,
    });
  } catch (error) {
    console.error("Delete Notification Error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to delete notification",
    });
  }
};

// @desc    Clear all notifications for logged-in user
// @route   DELETE /api/notifications
// @access  Private
const clearAllNotifications = async (req, res) => {
  try {
    const result = await Notification.deleteMany({ user: req.user._id });
    emitToUser(String(req.user._id), "notification:count", { unreadCount: 0 });

    return res.status(200).json({
      success: true,
      message: "All notifications cleared",
      deletedCount: result.deletedCount,
      unreadCount: 0,
    });
  } catch (error) {
    console.error("Clear Notifications Error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to clear notifications",
    });
  }
};

// @desc    Get user's notification preferences
// @route   GET /api/notifications/preferences
// @access  Private
const getNotificationPreferences = async (req, res) => {
  try {
    const user = await User.findById(req.user._id)
      .select("notificationPreferences")
      .lean();

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    return res.status(200).json({
      success: true,
      preferences: normalizeNotificationPreferences(
        user.notificationPreferences || {}
      ),
    });
  } catch (error) {
    console.error("Get Notification Preferences Error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch notification preferences",
    });
  }
};

// @desc    Update user's notification preferences
// @route   PUT /api/notifications/preferences
// @access  Private
const updateNotificationPreferences = async (req, res) => {
  try {
    const body = req.body || {};
    const updates = {};

    for (const key of ALLOWED_PREF_KEYS) {
      if (body[key] !== undefined) {
        if (typeof body[key] !== "boolean") {
          return res.status(400).json({
            success: false,
            message: `Preference "${key}" must be a boolean value`,
          });
        }
        updates[`notificationPreferences.${key}`] = body[key];
      }
    }

    if (Object.keys(updates).length === 0) {
      return res.status(400).json({
        success: false,
        message: "No valid notification preference fields provided",
      });
    }

    updates["notificationPreferences.updatedAt"] = new Date();

    const updatedUser = await User.findByIdAndUpdate(
      req.user._id,
      { $set: updates },
      { returnDocument: "after", runValidators: true }
    )
      .select("notificationPreferences")
      .lean();

    return res.status(200).json({
      success: true,
      message: "Notification preferences updated successfully",
      preferences: normalizeNotificationPreferences(
        updatedUser?.notificationPreferences || {}
      ),
    });
  } catch (error) {
    console.error("Update Notification Preferences Error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to update notification preferences",
    });
  }
};

module.exports = {
  getNotifications,
  getUnreadCount,
  markNotificationRead,
  markAllNotificationsRead,
  deleteNotification,
  clearAllNotifications,
  getNotificationPreferences,
  updateNotificationPreferences,
};
