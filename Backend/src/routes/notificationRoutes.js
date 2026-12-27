const express = require("express");
const { authenticateUser } = require("../middleware/authMiddleware");
const {
  getNotifications,
  getUnreadCount,
  markNotificationRead,
  markAllNotificationsRead,
  deleteNotification,
  clearAllNotifications,
  getNotificationPreferences,
  updateNotificationPreferences,
} = require("../controllers/notificationController");

const router = express.Router();

// All notification routes require authentication
router.use(authenticateUser);

router.get("/unread-count", getUnreadCount);
router.get("/preferences", getNotificationPreferences);
router.put("/preferences", updateNotificationPreferences);
router.patch("/read-all", markAllNotificationsRead);

router.get("/", getNotifications);
router.delete("/", clearAllNotifications);
router.patch("/:id/read", markNotificationRead);
router.delete("/:id", deleteNotification);

module.exports = router;
