const { Server } = require("socket.io");
const mongoose = require("mongoose");
const socketAuthMiddleware = require("../middleware/socketAuth");
const Conversation = require("../models/Conversation");

let ioInstance = null;
// Map<userId, Set<socketId>> to support multi-tab / multi-device presence accurately
const onlineUsers = new Map();

const getUserRoom = (userId) => `user:${String(userId)}`;
const getConversationRoom = (conversationId) =>
  `conversation:${String(conversationId)}`;

const isUserOnline = (userId) => {
  const sockets = onlineUsers.get(String(userId));
  return Boolean(sockets && sockets.size > 0);
};

const getOnlineUserIds = () => Array.from(onlineUsers.keys());

const emitToUser = (userId, event, payload) => {
  if (!ioInstance || !userId) return;
  ioInstance.to(getUserRoom(userId)).emit(event, payload);
};

const emitToConversation = (conversationId, event, payload) => {
  if (!ioInstance || !conversationId) return;
  ioInstance.to(getConversationRoom(conversationId)).emit(event, payload);
};

const verifyParticipant = async (conversationId, userId) => {
  if (!mongoose.isValidObjectId(conversationId)) return null;
  const conversation = await Conversation.findOne({
    _id: conversationId,
    participants: userId,
  })
    .select("_id participants buyer owner property")
    .lean();
  return conversation;
};

const createEventRateLimiter = (maxEvents, windowMs) => {
  const buckets = new Map();
  return (eventKey) => {
    const now = Date.now();
    const arr = (buckets.get(eventKey) || []).filter((ts) => now - ts < windowMs);
    if (arr.length >= maxEvents) {
      buckets.set(eventKey, arr);
      return false;
    }
    arr.push(now);
    buckets.set(eventKey, arr);
    return true;
  };
};

const initSocketServer = (httpServer, handlers = {}) => {
  if (ioInstance) return ioInstance;

  const allowedOrigins = (process.env.CLIENT_URL || "http://localhost:5173")
    .split(",")
    .map((s) => s.trim().replace(/\/+$/, ""))
    .filter(Boolean);

  const io = new Server(httpServer, {
    cors: {
      origin: (origin, callback) => {
        if (!origin) return callback(null, true);
        if (allowedOrigins.includes(origin.replace(/\/+$/, ""))) {
          return callback(null, true);
        }
        return callback(null, false);
      },
      credentials: true,
      methods: ["GET", "POST"],
    },
    pingTimeout: 25000,
    pingInterval: 20000,
    maxHttpBufferSize: 1e6,
  });

  io.use(socketAuthMiddleware);

  io.on("connection", (socket) => {
    const userId = socket.user._id;
    const userRoom = getUserRoom(userId);
    // Phase 13.11: Per-socket sliding-window event rate limits
    const allowJoin = createEventRateLimiter(20, 10_000);
    const allowTyping = createEventRateLimiter(30, 10_000);
    const allowMessage = createEventRateLimiter(20, 10_000);

    socket.join(userRoom);

    let sockets = onlineUsers.get(userId);
    const wasOffline = !sockets || sockets.size === 0;
    if (!sockets) {
      sockets = new Set();
      onlineUsers.set(userId, sockets);
    }
    sockets.add(socket.id);

    // Send initial presence snapshot to the connecting socket
    socket.emit("presence:snapshot", {
      onlineUserIds: getOnlineUserIds(),
    });

    if (wasOffline) {
      io.emit("user:online", { userId });
    }

    // Track rooms joined by this socket for clean typing-stop on disconnect
    const joinedConversations = new Set();

    socket.on("chat:join", async (payload = {}, ack) => {
      try {
        if (!allowJoin("join")) {
          if (typeof ack === "function") {
            ack({ ok: false, message: "Too many join requests" });
          }
          return;
        }
        const conversationId = payload?.conversationId;
        const conv = await verifyParticipant(conversationId, userId);
        if (!conv) {
          if (typeof ack === "function") {
            ack({ ok: false, message: "Unauthorized or invalid conversation" });
          }
          return;
        }
        const room = getConversationRoom(conv._id);
        await socket.join(room);
        joinedConversations.add(String(conv._id));
        if (typeof ack === "function") {
          ack({ ok: true, conversationId: String(conv._id) });
        }
      } catch (err) {
        if (typeof ack === "function") {
          ack({ ok: false, message: err.message || "Failed to join conversation" });
        }
      }
    });

    socket.on("chat:leave", async (payload = {}) => {
      const conversationId = payload?.conversationId;
      if (!mongoose.isValidObjectId(conversationId)) return;
      const room = getConversationRoom(conversationId);
      await socket.leave(room);
      joinedConversations.delete(String(conversationId));
      socket.to(room).emit("typing:stop", {
        conversationId: String(conversationId),
        userId,
      });
    });

    socket.on("typing:start", async (payload = {}) => {
      try {
        if (!allowTyping("typing")) return;
        const conversationId = payload?.conversationId;
        if (!mongoose.isValidObjectId(conversationId)) return;
        // Only emit if socket already verified and joined, or verify now
        if (!joinedConversations.has(String(conversationId))) {
          const conv = await verifyParticipant(conversationId, userId);
          if (!conv) return;
        }
        socket.to(getConversationRoom(conversationId)).emit("typing:start", {
          conversationId: String(conversationId),
          userId,
          userName: socket.user.name,
        });
      } catch {
        // Ignore transient typing errors
      }
    });

    socket.on("typing:stop", (payload = {}) => {
      const conversationId = payload?.conversationId;
      if (!mongoose.isValidObjectId(conversationId)) return;
      if (!joinedConversations.has(String(conversationId))) return;
      socket.to(getConversationRoom(conversationId)).emit("typing:stop", {
        conversationId: String(conversationId),
        userId,
      });
    });

    socket.on("message:send", async (payload = {}, ack) => {
      try {
        if (!allowMessage("msg")) {
          if (typeof ack === "function") {
            ack({
              ok: false,
              statusCode: 429,
              message: "Sending messages too quickly. Please slow down.",
            });
          }
          return;
        }
        if (typeof handlers.onMessageSend !== "function") {
          if (typeof ack === "function") {
            ack({ ok: false, message: "Real-time sending unavailable" });
          }
          return;
        }
        const result = await handlers.onMessageSend({
          userId,
          conversationId: payload?.conversationId,
          message: payload?.message,
        });
        if (typeof ack === "function") {
          ack({ ok: true, ...result });
        }
      } catch (err) {
        if (typeof ack === "function") {
          ack({
            ok: false,
            statusCode: err.statusCode || 500,
            message: err.message || "Failed to send message",
          });
        }
      }
    });

    socket.on("message:read", async (payload = {}, ack) => {
      try {
        if (typeof handlers.onMessageRead !== "function") {
          if (typeof ack === "function") {
            ack({ ok: false, message: "Read receipts unavailable" });
          }
          return;
        }
        const result = await handlers.onMessageRead({
          userId,
          conversationId: payload?.conversationId,
        });
        if (typeof ack === "function") {
          ack({ ok: true, ...result });
        }
      } catch (err) {
        if (typeof ack === "function") {
          ack({
            ok: false,
            statusCode: err.statusCode || 500,
            message: err.message || "Failed to mark messages as read",
          });
        }
      }
    });

    socket.on("disconnect", () => {
      joinedConversations.forEach((convId) => {
        socket.to(getConversationRoom(convId)).emit("typing:stop", {
          conversationId: convId,
          userId,
        });
      });

      const activeSet = onlineUsers.get(userId);
      if (activeSet) {
        activeSet.delete(socket.id);
        if (activeSet.size === 0) {
          onlineUsers.delete(userId);
          io.emit("user:offline", { userId });
        }
      }
    });
  });

  ioInstance = io;
  return io;
};

const getIO = () => ioInstance;

const closeSocketServer = async () => {
  if (!ioInstance) return;
  const activeIo = ioInstance;
  ioInstance = null;
  onlineUsers.clear();
  await new Promise((resolve) => activeIo.close(() => resolve()));
};

module.exports = {
  initSocketServer,
  closeSocketServer,
  getIO,
  getUserRoom,
  getConversationRoom,
  emitToUser,
  emitToConversation,
  isUserOnline,
  getOnlineUserIds,
};
