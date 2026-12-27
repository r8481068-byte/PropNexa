const User = require("../models/User");
const { verifyAccessToken } = require("../utils/tokenUtils");

const extractSocketToken = (socket) => {
  const authToken = socket.handshake.auth?.token;
  if (typeof authToken === "string" && authToken.trim()) {
    return authToken.replace(/^Bearer\s+/i, "").trim();
  }

  const header = socket.handshake.headers?.authorization;
  if (typeof header === "string" && header.startsWith("Bearer ")) {
    return header.slice(7).trim();
  }

  return "";
};

const socketAuthMiddleware = async (socket, next) => {
  try {
    const token = extractSocketToken(socket);
    if (!token) {
      return next(new Error("AUTHENTICATION_REQUIRED"));
    }

    let decoded;
    try {
      decoded = verifyAccessToken(token);
    } catch {
      return next(new Error("INVALID_OR_EXPIRED_TOKEN"));
    }

    if (!decoded?.userId) {
      return next(new Error("INVALID_TOKEN_PAYLOAD"));
    }

    const user = await User.findById(decoded.userId)
      .select("_id name role isVerified isBlocked")
      .lean();

    if (!user) {
      return next(new Error("USER_NOT_FOUND"));
    }

    if (user.isBlocked) {
      return next(new Error("ACCOUNT_BLOCKED"));
    }

    socket.user = {
      _id: user._id.toString(),
      name: user.name,
      role: user.role,
      isVerified: Boolean(user.isVerified),
    };

    return next();
  } catch (error) {
    console.error("Socket Auth Error:", error.message);
    return next(new Error("SOCKET_AUTH_FAILED"));
  }
};

module.exports = socketAuthMiddleware;
