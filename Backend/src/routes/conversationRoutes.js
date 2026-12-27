const express = require("express");
const { rateLimit } = require("express-rate-limit");
const { authenticateUser } = require("../middleware/authMiddleware");
const {
  createOrGetConversation,
  getConversations,
  getUnreadMessagesCount,
  getConversationById,
  toggleArchiveConversation,
  getMessages,
  postMessage,
  markRead,
} = require("../controllers/conversationController");

const router = express.Router();

const messageSendLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 60,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Sending messages too quickly. Please slow down.",
  },
});

// All conversation & message routes require authentication
router.use(authenticateUser);

router.get("/unread-count", getUnreadMessagesCount);
router.post("/", createOrGetConversation);
router.get("/", getConversations);

router.get("/:id", getConversationById);
router.patch("/:id/archive", toggleArchiveConversation);
router.get("/:id/messages", getMessages);
router.post("/:id/messages", messageSendLimiter, postMessage);
router.patch("/:id/read", markRead);

module.exports = router;
