const mongoose = require("mongoose");
const Conversation = require("../models/Conversation");
const Message = require("../models/Message");
const Property = require("../models/Property");
const Inquiry = require("../models/Inquiry");
const {
  emitToUser,
  emitToConversation,
  isUserOnline,
} = require("./socketService");
const { createAndEmitNotification } = require("./notificationService");

class ChatError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.statusCode = statusCode;
  }
}

const buildConversationKey = (buyerId, ownerId, propertyId) =>
  `${String(buyerId)}:${String(ownerId)}:${propertyId ? String(propertyId) : "general"}`;

const serializeUnreadCounts = (mapOrObj) => {
  if (!mapOrObj) return {};
  if (mapOrObj instanceof Map) {
    return Object.fromEntries(mapOrObj.entries());
  }
  return { ...mapOrObj };
};

const getUserUnreadMessageTotal = async (userId) => {
  if (!userId || !mongoose.isValidObjectId(userId)) return 0;
  const key = String(userId);
  const conversations = await Conversation.find({
    participants: userId,
    archivedBy: { $ne: userId },
  })
    .select("unreadCounts")
    .lean();

  return conversations.reduce((sum, conv) => {
    const counts = serializeUnreadCounts(conv.unreadCounts);
    return sum + (Number(counts[key]) || 0);
  }, 0);
};

const formatConversationForUser = (conv, userId) => {
  const uid = String(userId);
  const unreadObj = serializeUnreadCounts(conv.unreadCounts);
  const participants = Array.isArray(conv.participants) ? conv.participants : [];
  const otherUser =
    participants.find((p) => String(p?._id || p) !== uid) || null;
  const otherUserId = otherUser?._id ? String(otherUser._id) : null;
  const archivedBy = Array.isArray(conv.archivedBy)
    ? conv.archivedBy.map((id) => String(id))
    : [];

  return {
    ...conv,
    unreadCounts: unreadObj,
    unreadCount: Number(unreadObj[uid]) || 0,
    isArchived: archivedBy.includes(uid),
    otherParticipant: otherUser,
    otherParticipantOnline: otherUserId ? isUserOnline(otherUserId) : false,
  };
};

const getOrCreateConversation = async ({
  requester,
  propertyId = null,
  inquiryId = null,
  recipientId = null,
}) => {
  let propertyDoc = null;
  let inquiryDoc = null;
  let buyerId = null;
  let ownerId = null;

  if (inquiryId) {
    if (!mongoose.isValidObjectId(inquiryId)) {
      throw new ChatError(400, "Invalid inquiry ID");
    }
    inquiryDoc = await Inquiry.findById(inquiryId)
      .select("_id property buyer owner")
      .lean();
    if (!inquiryDoc) {
      throw new ChatError(404, "Inquiry not found");
    }
    const requesterId = String(requester._id);
    if (
      String(inquiryDoc.buyer) !== requesterId &&
      String(inquiryDoc.owner) !== requesterId
    ) {
      throw new ChatError(403, "You are not a participant of this inquiry");
    }
    buyerId = String(inquiryDoc.buyer);
    ownerId = String(inquiryDoc.owner);
    propertyId = inquiryDoc.property ? String(inquiryDoc.property) : propertyId;
  }

  if (propertyId) {
    if (!mongoose.isValidObjectId(propertyId)) {
      throw new ChatError(400, "Invalid property ID");
    }
    propertyDoc = await Property.findOne({
      _id: propertyId,
      isRemoved: { $ne: true },
    })
      .select("_id owner title city state price listingType propertyType images status")
      .lean();

    if (!propertyDoc) {
      throw new ChatError(404, "Property not found");
    }

    if (!inquiryDoc) {
      if (propertyDoc.status !== "approved") {
        throw new ChatError(
          404,
          "You can only start a chat for approved property listings"
        );
      }

      if (String(propertyDoc.owner) === String(requester._id)) {
        // Owner can only initiate from an existing inquiry or with an explicit buyer recipientId
        if (!recipientId || !mongoose.isValidObjectId(recipientId)) {
          throw new ChatError(
            400,
            "Property owners cannot start a chat with themselves"
          );
        }
        buyerId = String(recipientId);
        ownerId = String(requester._id);
      } else {
        if (requester.role !== "buyer") {
          throw new ChatError(
            403,
            "Only buyers can initiate a new conversation with a property owner"
          );
        }
        buyerId = String(requester._id);
        ownerId = String(propertyDoc.owner);
      }
    }
  } else if (!inquiryDoc) {
    throw new ChatError(
      400,
      "A valid propertyId or inquiryId is required to start a conversation"
    );
  }

  if (buyerId === ownerId) {
    throw new ChatError(400, "Cannot create a conversation with yourself");
  }

  // Also link latest matching inquiry automatically if buyer didn't specify inquiryId
  if (!inquiryDoc && propertyDoc) {
    inquiryDoc = await Inquiry.findOne({
      property: propertyDoc._id,
      buyer: buyerId,
      owner: ownerId,
    })
      .sort({ createdAt: -1 })
      .select("_id")
      .lean();
  }

  const conversationKey = buildConversationKey(
    buyerId,
    ownerId,
    propertyDoc?._id || null
  );

  let created = false;
  let conversation = await Conversation.findOne({ conversationKey });

  if (!conversation) {
    try {
      conversation = await Conversation.create({
        participants: [buyerId, ownerId],
        buyer: buyerId,
        owner: ownerId,
        property: propertyDoc?._id || null,
        inquiry: inquiryDoc?._id || null,
        conversationKey,
        lastMessage: "",
        lastMessageAt: new Date(),
        unreadCounts: {
          [buyerId]: 0,
          [ownerId]: 0,
        },
        archivedBy: [],
      });
      created = true;
    } catch (err) {
      // Handle race condition where duplicate key was inserted concurrently
      if (err.code === 11000) {
        conversation = await Conversation.findOne({ conversationKey });
      } else {
        throw err;
      }
    }
  } else {
    let dirty = false;
    if (inquiryDoc && !conversation.inquiry) {
      conversation.inquiry = inquiryDoc._id;
      dirty = true;
    }
    // Unarchive for requester if they explicitly re-open the conversation
    if (
      conversation.archivedBy.some((id) => String(id) === String(requester._id))
    ) {
      conversation.archivedBy = conversation.archivedBy.filter(
        (id) => String(id) !== String(requester._id)
      );
      dirty = true;
    }
    if (dirty) await conversation.save();
  }

  const populated = await Conversation.findById(conversation._id)
    .populate("participants", "name role profileImage")
    .populate("buyer", "name role profileImage")
    .populate("owner", "name role profileImage")
    .populate(
      "property",
      "title city state price listingType propertyType images status"
    )
    .populate("inquiry", "status message createdAt")
    .lean();

  return {
    conversation: formatConversationForUser(populated, requester._id),
    created,
  };
};

const sendMessageToConversation = async ({
  userId,
  conversationId,
  message,
}) => {
  if (!mongoose.isValidObjectId(conversationId)) {
    throw new ChatError(400, "Invalid conversation ID");
  }

  const trimmed = typeof message === "string" ? message.trim() : "";
  if (!trimmed) {
    throw new ChatError(400, "Message cannot be empty");
  }
  if (trimmed.length > 2000) {
    throw new ChatError(400, "Message cannot exceed 2000 characters");
  }

  const conversation = await Conversation.findOne({
    _id: conversationId,
    participants: userId,
  }).populate("property", "title");

  if (!conversation) {
    const exists = await Conversation.exists({ _id: conversationId });
    if (!exists) throw new ChatError(404, "Conversation not found");
    throw new ChatError(403, "You are not authorized to send messages here");
  }

  const senderId = String(userId);
  const receiverObj = conversation.participants.find(
    (p) => String(p) !== senderId
  );
  if (!receiverObj) {
    throw new ChatError(400, "Conversation recipient not found");
  }
  const receiverId = String(receiverObj);

  const receiverOnline = isUserOnline(receiverId);
  const now = new Date();

  // 1. PERSIST MESSAGE IN MONGODB FIRST
  const createdMessage = await Message.create({
    conversation: conversation._id,
    sender: senderId,
    receiver: receiverId,
    message: trimmed,
    messageType: "text",
    status: receiverOnline ? "delivered" : "sent",
    deliveredAt: receiverOnline ? now : null,
  });

  // 2. Update conversation metadata & increment receiver unread count
  conversation.lastMessage = trimmed.slice(0, 500);
  conversation.lastMessageAt = now;
  conversation.lastMessageSender = senderId;

  const currentUnread = Number(conversation.unreadCounts?.get(receiverId)) || 0;
  conversation.unreadCounts.set(receiverId, currentUnread + 1);
  // Ensure archived conversation resurfaces on new incoming message
  conversation.archivedBy = conversation.archivedBy.filter(
    (id) => String(id) !== receiverId && String(id) !== senderId
  );
  await conversation.save();

  const populatedMessage = await Message.findById(createdMessage._id)
    .populate("sender", "name role profileImage")
    .populate("receiver", "name role profileImage")
    .lean();

  const receiverTotalUnread = await getUserUnreadMessageTotal(receiverId);
  const senderTotalUnread = await getUserUnreadMessageTotal(senderId);

  // 3. Emit real-time Socket.IO events AFTER persistence succeeds
  const payload = {
    conversationId: String(conversation._id),
    message: populatedMessage,
    lastMessage: conversation.lastMessage,
    lastMessageAt: conversation.lastMessageAt,
  };

  emitToConversation(conversation._id, "message:new", payload);
  emitToUser(receiverId, "message:new", {
    ...payload,
    unreadCount: currentUnread + 1,
    totalUnreadMessages: receiverTotalUnread,
  });
  emitToUser(senderId, "message:new", {
    ...payload,
    unreadCount: Number(conversation.unreadCounts?.get(senderId)) || 0,
    totalUnreadMessages: senderTotalUnread,
  });
  emitToUser(receiverId, "conversation:updated", {
    conversationId: String(conversation._id),
    lastMessage: conversation.lastMessage,
    lastMessageAt: conversation.lastMessageAt,
    unreadCount: currentUnread + 1,
    totalUnreadMessages: receiverTotalUnread,
  });

  if (receiverOnline) {
    emitToUser(senderId, "message:delivered", {
      conversationId: String(conversation._id),
      messageId: String(createdMessage._id),
      deliveredAt: now,
    });
  }

  // 4. Non-blocking persisted notification respecting receiver's chat preference
  const senderName = populatedMessage?.sender?.name || "Someone";
  const propTitle = conversation.property?.title
    ? ` about "${conversation.property.title}"`
    : "";

  await createAndEmitNotification({
    userId: receiverId,
    title: `New message from ${senderName}`,
    message: `${trimmed.slice(0, 120)}${trimmed.length > 120 ? "…" : ""}${
      propTitle ? ` (${propTitle.trim()})` : ""
    }`,
    type: "chat_message",
    category: "chat",
    relatedProperty: conversation.property?._id || null,
    relatedConversation: conversation._id,
    metadata: {
      senderName,
      conversationId: String(conversation._id),
    },
  });

  return {
    message: populatedMessage,
    conversationId: String(conversation._id),
    lastMessage: conversation.lastMessage,
    lastMessageAt: conversation.lastMessageAt,
  };
};

const markConversationRead = async ({ userId, conversationId }) => {
  if (!mongoose.isValidObjectId(conversationId)) {
    throw new ChatError(400, "Invalid conversation ID");
  }

  const conversation = await Conversation.findOne({
    _id: conversationId,
    participants: userId,
  });

  if (!conversation) {
    const exists = await Conversation.exists({ _id: conversationId });
    if (!exists) throw new ChatError(404, "Conversation not found");
    throw new ChatError(403, "You are not authorized to access this conversation");
  }

  const readerId = String(userId);
  const now = new Date();

  const result = await Message.updateMany(
    {
      conversation: conversation._id,
      receiver: readerId,
      status: { $ne: "read" },
    },
    {
      $set: { status: "read", readAt: now },
    }
  );

  conversation.unreadCounts.set(readerId, 0);
  await conversation.save();

  const otherId = conversation.participants
    .map((p) => String(p))
    .find((id) => id !== readerId);

  const totalUnreadMessages = await getUserUnreadMessageTotal(readerId);

  if (result.modifiedCount > 0 && otherId) {
    emitToUser(otherId, "message:read", {
      conversationId: String(conversation._id),
      readBy: readerId,
      readAt: now,
    });
    emitToConversation(conversation._id, "message:read", {
      conversationId: String(conversation._id),
      readBy: readerId,
      readAt: now,
    });
  }

  emitToUser(readerId, "conversation:updated", {
    conversationId: String(conversation._id),
    unreadCount: 0,
    totalUnreadMessages,
  });

  return {
    conversationId: String(conversation._id),
    markedReadCount: result.modifiedCount,
    totalUnreadMessages,
  };
};

module.exports = {
  ChatError,
  getOrCreateConversation,
  sendMessageToConversation,
  markConversationRead,
  getUserUnreadMessageTotal,
  formatConversationForUser,
};
