const express = require("express");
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

// All conversation & message routes require authentication
router.use(authenticateUser);

router.get("/unread-count", getUnreadMessagesCount);
router.post("/", createOrGetConversation);
router.get("/", getConversations);

router.get("/:id", getConversationById);
router.patch("/:id/archive", toggleArchiveConversation);
router.get("/:id/messages", getMessages);
router.post("/:id/messages", postMessage);
router.patch("/:id/read", markRead);

module.exports = router;
