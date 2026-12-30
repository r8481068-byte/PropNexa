const mongoose = require("mongoose");
const logger = require("../utils/logger");

// Explicit pool & timeout settings (PR-04):
// - maxPoolSize: 20 balances concurrency against Atlas free/starter connection caps.
// - serverSelectionTimeoutMS: 10000 fails fast enough on unreachable clusters without flaky false timeouts.
// - socketTimeoutMS: 45000 protects against hung sockets under slow WAN / failover events.
const DB_CONNECTION_OPTIONS = {
  maxPoolSize: 20,
  serverSelectionTimeoutMS: 10000,
  socketTimeoutMS: 45000,
};

let listenersRegistered = false;

const registerConnectionListeners = () => {
  if (listenersRegistered) return;
  listenersRegistered = true;

  mongoose.connection.on("error", (error) => {
    logger.error("MONGODB_CONNECTION_ERROR", {
      errorName: error?.name || "Error",
      detail: error?.message || "Unknown MongoDB error",
    });
  });

  mongoose.connection.on("disconnected", () => {
    logger.warn("MONGODB_DISCONNECTED");
  });

  mongoose.connection.on("reconnected", () => {
    logger.info("MONGODB_RECONNECTED", {
      host: mongoose.connection.host || null,
    });
  });
};

const connectDB = async () => {
  registerConnectionListeners();

  try {
    const connection = await mongoose.connect(
      process.env.MONGODB_URI,
      DB_CONNECTION_OPTIONS
    );

    logger.info("MONGODB_CONNECTED", {
      host: connection.connection.host,
      maxPoolSize: DB_CONNECTION_OPTIONS.maxPoolSize,
      serverSelectionTimeoutMS: DB_CONNECTION_OPTIONS.serverSelectionTimeoutMS,
      socketTimeoutMS: DB_CONNECTION_OPTIONS.socketTimeoutMS,
    });

    console.log(
      `MongoDB Connected: ${connection.connection.host}`
    );
  } catch (error) {
    logger.captureException(error, { phase: "connectDB" });
    console.error("MongoDB Connection Failed:", error.message);
    process.exit(1);
  }
};

module.exports = connectDB;
module.exports.DB_CONNECTION_OPTIONS = DB_CONNECTION_OPTIONS;
