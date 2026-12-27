const mongoose = require("mongoose");
const Conversation = require("../models/Conversation");
const Message = require("../models/Message");
const {
  ChatError,
  getOrCreateConversation,
  sendMessageToConversation,
  markConversationRead,
  getUserUnreadMessageTotal,
  formatConversationForUser,
} = require("../services/chatService");

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// @desc    Create or retrieve an existing buyer-owner-property conversation
// @route   POST /api/conversations
// @access  Private
const createOrGetConversation = async (req, res) => {
  try {
    const { propertyId, inquiryId, recipientId } = req.body || {};
    const { conversation, created } = await getOrCreateConversation({
      requester: req.user,
      propertyId: propertyId || null,
      inquiryId: inquiryId || null,
      recipientId: recipientId || null,
    });

    return res.status(created ? 201 : 200).json({
      success: true,
      message: created
        ? "Conversation started successfully"
        : "Conversation retrieved successfully",
      conversation,
      created,
    });
  } catch (error) {
    if (error instanceof ChatError) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message,
      });
    }
    console.error("Create Conversation Error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to start conversation",
    });
  }
};

// @desc    List conversations for logged-in user (search, unread filter, archive filter)
// @route   GET /api/conversations
// @access  Private
const getConversations = async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 30));
    const search =
      typeof req.query.search === "string" ? req.query.search.trim().slice(0, 80) : "";
    const filterMode = req.query.filter || "active"; // active | unread | archived

    const mongoFilter = { participants: req.user._id };
    if (filterMode === "archived") {
      mongoFilter.archivedBy = req.user._id;
    } else {
      mongoFilter.archivedBy = { $ne: req.user._id };
    }

    const docs = await Conversation.find(mongoFilter)
      .sort({ lastMessageAt: -1 })
      .populate("participants", "name role profileImage")
      .populate("buyer", "name role profileImage")
      .populate("owner", "name role profileImage")
      .populate(
        "property",
        "title city state price listingType propertyType images status"
      )
      .populate("inquiry", "status message createdAt")
      .lean();

    let formatted = docs.map((c) => formatConversationForUser(c, req.user._id));

    if (filterMode === "unread") {
      formatted = formatted.filter((c) => c.unreadCount > 0);
    }

    if (search) {
      const rx = new RegExp(escapeRegex(search), "i");
      formatted = formatted.filter(
        (c) =>
          rx.test(c.otherParticipant?.name || "") ||
          rx.test(c.property?.title || "") ||
          rx.test(c.property?.city || "") ||
          rx.test(c.lastMessage || "")
      );
    }

    const totalItems = formatted.length;
    const paged = formatted.slice((page - 1) * limit, page * limit);
    const totalUnreadMessages = await getUserUnreadMessageTotal(req.user._id);

    return res.status(200).json({
      success: true,
      conversations: paged,
      totalUnreadMessages,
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
    console.error("Get Conversations Error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch conversations",
    });
  }
};

// @desc    Get total unread message count across active conversations
// @route   GET /api/conversations/unread-count
// @access  Private
const getUnreadMessagesCount = async (req, res) => {
  try {
    const unreadCount = await getUserUnreadMessageTotal(req.user._id);
    return res.status(200).json({
      success: true,
      unreadCount,
    });
  } catch (error) {
    console.error("Get Unread Messages Count Error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch unread message count",
    });
  }
};

// @desc    Get a single conversation (participant only)
// @route   GET /api/conversations/:id
// @access  Private
const getConversationById = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid conversation ID",
      });
    }

    const conversation = await Conversation.findById(id)
      .populate("participants", "name role profileImage")
      .populate("buyer", "name role profileImage")
      .populate("owner", "name role profileImage")
      .populate(
        "property",
        "title city state price listingType propertyType images status"
      )
      .populate("inquiry", "status message createdAt")
      .lean();

    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found",
      });
    }

    const isParticipant = conversation.participants.some(
      (p) => String(p._id) === String(req.user._id)
    );
    if (!isParticipant) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to view this conversation",
      });
    }

    return res.status(200).json({
      success: true,
      conversation: formatConversationForUser(conversation, req.user._id),
    });
  } catch (error) {
    console.error("Get Conversation By ID Error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch conversation",
    });
  }
};

// @desc    Archive or unarchive a conversation for logged-in user
// @route   PATCH /api/conversations/:id/archive
// @access  Private
const toggleArchiveConversation = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid conversation ID",
      });
    }

    const conversation = await Conversation.findOne({
      _id: id,
      participants: req.user._id,
    });

    if (!conversation) {
      const exists = await Conversation.exists({ _id: id });
      if (!exists) {
        return res.status(404).json({
          success: false,
          message: "Conversation not found",
        });
      }
      return res.status(403).json({
        success: false,
        message: "You are not authorized to modify this conversation",
      });
    }

    const uid = String(req.user._id);
    const shouldArchive =
      typeof req.body?.archived === "boolean"
        ? req.body.archived
        : !conversation.archivedBy.some((item) => String(item) === uid);

    if (shouldArchive) {
      if (!conversation.archivedBy.some((item) => String(item) === uid)) {
        conversation.archivedBy.push(req.user._id);
      }
    } else {
      conversation.archivedBy = conversation.archivedBy.filter(
        (item) => String(item) !== uid
      );
    }

    await conversation.save();

    return res.status(200).json({
      success: true,
      message: shouldArchive
        ? "Conversation archived"
        : "Conversation unarchived",
      isArchived: shouldArchive,
    });
  } catch (error) {
    console.error("Archive Conversation Error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to update conversation archive state",
    });
  }
};

// @desc    Get paginated message history (oldest-to-newest within page, supports loading older via before/page)
// @route   GET /api/conversations/:id/messages
// @access  Private
const getMessages = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid conversation ID",
      });
    }

    const conversation = await Conversation.findById(id)
      .select("_id participants")
      .lean();
    if (!conversation) {
      return res.status(404).json({
        success: false,
        message: "Conversation not found",
      });
    }

    const isParticipant = conversation.participants.some(
      (p) => String(p) === String(req.user._id)
    );
    if (!isParticipant) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to view these messages",
      });
    }

    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 25));
    const filter = { conversation: id };

    if (req.query.before) {
      const beforeDate = new Date(req.query.before);
      if (!Number.isNaN(beforeDate.getTime())) {
        filter.createdAt = { $lt: beforeDate };
      }
    }

    const docs = await Message.find(filter)
      .sort({ createdAt: -1 })
      .limit(limit + 1)
      .populate("sender", "name role profileImage")
      .populate("receiver", "name role profileImage")
      .lean();

    const hasMore = docs.length > limit;
    const sliced = hasMore ? docs.slice(0, limit) : docs;
    // Return ascending chronological order for chat UI
    const messages = sliced.reverse();

    return res.status(200).json({
      success: true,
      messages,
      hasMore,
      oldestCursor: messages.length > 0 ? messages[0].createdAt : null,
    });
  } catch (error) {
    console.error("Get Messages Error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to fetch messages",
    });
  }
};

// @desc    Send a message inside a conversation (persists before emit)
// @route   POST /api/conversations/:id/messages
// @access  Private
const postMessage = async (req, res) => {
  try {
    const result = await sendMessageToConversation({
      userId: req.user._id,
      conversationId: req.params.id,
      message: req.body?.message,
    });

    return res.status(201).json({
      success: true,
      message: "Message sent",
      data: result.message,
      conversationId: result.conversationId,
      lastMessage: result.lastMessage,
      lastMessageAt: result.lastMessageAt,
    });
  } catch (error) {
    if (error instanceof ChatError) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message,
      });
    }
    console.error("Post Message Error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to send message",
    });
  }
};

// @desc    Mark all unread messages in a conversation as read
// @route   PATCH /api/conversations/:id/read
// @access  Private
const markRead = async (req, res) => {
  try {
    const result = await markConversationRead({
      userId: req.user._id,
      conversationId: req.params.id,
    });

    return res.status(200).json({
      success: true,
      message: "Messages marked as read",
      ...result,
    });
  } catch (error) {
    if (error instanceof ChatError) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message,
      });
    }
    console.error("Mark Conversation Read Error:", error.message);
    return res.status(500).json({
      success: false,
      message: "Failed to mark messages as read",
    });
  }
};

module.exports = {
  createOrGetConversation,
  getConversations,
  getUnreadMessagesCount,
  getConversationById,
  toggleArchiveConversation,
  getMessages,
  postMessage,
  markRead,
};
