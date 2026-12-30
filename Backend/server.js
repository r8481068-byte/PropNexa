require("dotenv").config();
const dns = require("node:dns");

// Respect OS/cloud DNS in production; allow CUSTOM_DNS_SERVERS override everywhere,
// and keep Google/Cloudflare fallback only in non-production for local ISPs blocking SRV lookups
const customDnsServers = (process.env.CUSTOM_DNS_SERVERS || "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);
if (customDnsServers.length > 0) {
  try {
    dns.setServers(customDnsServers);
  } catch {
    // Fall back to OS resolver if invalid DNS configuration is supplied
  }
} else if (process.env.NODE_ENV !== "production") {
  dns.setServers(["8.8.8.8", "1.1.1.1"]);
}

const http = require("node:http");
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const helmet = require("helmet");
const compression = require("compression");
const cookieParser = require("cookie-parser");
const { rateLimit } = require("express-rate-limit");
const authRoutes = require("./src/routes/authRoutes");

const connectDB = require("./src/config/db");
const userRoutes = require("./src/routes/userRoutes");
const propertyRoutes = require("./src/routes/propertyRoutes");
const favoriteRoutes = require("./src/routes/favoriteRoutes");
const inquiryRoutes = require("./src/routes/inquiryRoutes");
const activityRoutes = require("./src/routes/activityRoutes");
const aiRoutes = require("./src/routes/aiRoutes");
const recommendationRoutes = require("./src/routes/recommendationRoutes");
const comparisonRoutes = require("./src/routes/comparisonRoutes");
const estimationRoutes = require("./src/routes/estimationRoutes");
const adminRoutes = require("./src/routes/adminRoutes");
const reportRoutes = require("./src/routes/reportRoutes");
const notificationRoutes = require("./src/routes/notificationRoutes");
const conversationRoutes = require("./src/routes/conversationRoutes");
const availabilityRoutes = require("./src/routes/availabilityRoutes");
const appointmentRoutes = require("./src/routes/appointmentRoutes");
const { initSocketServer, closeSocketServer } = require("./src/services/socketService");
const {
  startReminderScheduler,
  stopReminderScheduler,
} = require("./src/services/reminderService");
const rejectUnsafeKeys = require("./src/middleware/rejectUnsafeKeys");
const { validateEnv } = require("./src/config/env");
const logger = require("./src/utils/logger");
const { recordRequestMetric } = require("./src/utils/metrics");
const {
  sendMessageToConversation,
  markConversationRead,
} = require("./src/services/chatService");

// Validate environment variables (already loaded via dotenv on line 1)
const envCheck = validateEnv({ exitOnError: true });
for (const warning of envCheck.warnings) {
  logger.warn("ENV_WARNING", { detail: warning });
}

// Initialize Express
const app = express();

// Trust proxy configuration (PR-02):
// - In production (e.g. Render single reverse proxy), default to 1 hop so req.ip and
//   rate-limit keys use the real client IP without trusting arbitrary spoofed headers.
// - In non-production, default to false (direct local connections).
// - Override via TRUST_PROXY env var with a non-negative integer hop count or "false".
const isProd = process.env.NODE_ENV === "production";
const rawTrustProxy = (process.env.TRUST_PROXY || "").trim().toLowerCase();
let trustProxyValue = isProd ? 1 : false;
if (rawTrustProxy === "false" || rawTrustProxy === "0") {
  trustProxyValue = false;
} else if (/^\d+$/.test(rawTrustProxy)) {
  trustProxyValue = Number(rawTrustProxy);
} else if (rawTrustProxy.length > 0) {
  logger.warn("ENV_WARNING", {
    detail: `Ignoring unsupported TRUST_PROXY value "${rawTrustProxy}"; expected "false" or a non-negative integer hop count.`,
  });
}
app.set("trust proxy", trustProxyValue);

// Security middleware (Phase 13.10)
app.use(
  helmet({
    crossOriginResourcePolicy: { policy: "cross-origin" },
    referrerPolicy: { policy: "strict-origin-when-cross-origin" },
    hsts: isProd
      ? { maxAge: 31536000, includeSubDomains: true, preload: true }
      : false,
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        imgSrc: ["'self'", "data:", "https://res.cloudinary.com"],
        connectSrc: ["'self'"],
      },
    },
  })
);

// Phase 12.5: Response compression (gzip/deflate for text & JSON APIs)
app.use(compression({ threshold: 1024 }));

// Phase 12.5 + 14.8 + 14.11: Request correlation ID, response-time header, structured log & metrics
app.use((req, res, next) => {
  const incomingId = req.headers["x-request-id"];
  const requestId =
    typeof incomingId === "string" && incomingId.trim().length > 0 && incomingId.length <= 64
      ? incomingId.trim()
      : logger.generateRequestId();
  req.requestId = requestId;
  res.setHeader("X-Request-Id", requestId);

  const startNs = process.hrtime.bigint();
  const originalEnd = res.end;
  res.end = function (...args) {
    const durationMs = Number(process.hrtime.bigint() - startNs) / 1e6;
    if (!res.headersSent) {
      res.setHeader("X-Response-Time", `${durationMs.toFixed(1)}ms`);
    }
    res.locals.__durationMs = durationMs;
    return originalEnd.apply(this, args);
  };

  res.on("finish", () => {
    const durationMs = Number((res.locals.__durationMs || 0).toFixed(1));
    recordRequestMetric(res.statusCode, durationMs);
    if (req.path !== "/api/health" && req.path !== "/api/ready") {
      const level =
        res.statusCode >= 500 ? "error" : res.statusCode >= 400 ? "warn" : "info";
      logger[level]("HTTP_REQUEST", {
        requestId,
        method: req.method,
        route: req.path,
        status: res.statusCode,
        durationMs,
      });
    }
  });
  next();
});

// Phase 13.10: Strict CORS origin allowlist (never wildcard with credentials)
const allowedOrigins = (process.env.CLIENT_URL || "http://localhost:5173")
  .split(",")
  .map((s) => s.trim().replace(/\/+$/, ""))
  .filter(Boolean);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true); // Allow curl/Postman/server-to-server
      const normalized = origin.replace(/\/+$/, "");
      if (allowedOrigins.includes(normalized)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
    methods: ["GET", "HEAD", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  })
);

// General middleware with strict payload size limits & unsafe-key rejection (Phase 13.4/13.5)
app.use(express.json({ limit: "100kb" }));
app.use(express.urlencoded({ extended: true, limit: "100kb" }));
app.use(cookieParser());
app.use(rejectUnsafeKeys);


// Rate limiting: stricter for auth/mutations, generous for read browsing
const authStrictLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many authentication attempts. Please try again later.",
  },
});

const authGeneralLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 120,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many requests. Please try again later.",
  },
});

const apiReadLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 500,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  skip: (req) => !["GET", "HEAD", "OPTIONS"].includes(req.method),
  message: {
    success: false,
    message: "Too many read requests. Please try again later.",
  },
});

const apiWriteLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 120,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  skip: (req) => ["GET", "HEAD", "OPTIONS"].includes(req.method),
  message: {
    success: false,
    message: "Too many requests. Please try again later.",
  },
});

// Sensitive API cache-control middleware (PR-05)
// Prevents browsers and shared proxies from caching auth tokens or private user/admin data.
const noStoreHeaders = (req, res, next) => {
  res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, private");
  res.setHeader("Pragma", "no-cache");
  res.setHeader("Expires", "0");
  next();
};

app.use("/api/auth", noStoreHeaders);
app.use(["/api/auth/login", "/api/auth/register"], authStrictLimiter);
app.use("/api/auth", authGeneralLimiter, authRoutes);

app.use("/api", apiReadLimiter, apiWriteLimiter);
app.use("/api/users", noStoreHeaders, userRoutes);
app.use("/api/properties", propertyRoutes);
app.use("/api/favorites", favoriteRoutes);
app.use("/api/inquiries", inquiryRoutes);
app.use("/api/activity", activityRoutes);
app.use("/api/ai", aiRoutes);
app.use("/api/recommendations", recommendationRoutes);
app.use("/api/comparisons", comparisonRoutes);
app.use("/api/estimations", estimationRoutes);
app.use("/api/admin", noStoreHeaders, adminRoutes);
app.use("/api/reports", reportRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/conversations", conversationRoutes);
app.use("/api/availability", availabilityRoutes);
app.use("/api/appointments", appointmentRoutes);


// Liveness probe (backward-compatible)
app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "PropNexa Backend is running successfully!",
    status: "Healthy",
    uptimeSeconds: Math.floor(process.uptime()),
  });
});

// Phase 14.7: Readiness probe (verifies MongoDB connection state without heavy queries or credential leaks)
app.get("/api/ready", (req, res) => {
  const dbState = mongoose.connection.readyState; // 1 = connected
  const ready = dbState === 1;
  return res.status(ready ? 200 : 503).json({
    success: ready,
    status: ready ? "Ready" : "Unavailable",
    dependencies: {
      database: ready ? "connected" : "disconnected",
    },
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "API route not found",
  });
});

// Phase 13.13: Centralized safe error handler (no stack traces, paths, or secrets leaked)
app.use((err, req, res, _next) => {
  if (err?.code === "LIMIT_FILE_SIZE") {
    return res.status(400).json({
      success: false,
      message: "Uploaded file exceeds the maximum allowed size limit",
    });
  }
  if (err?.code === "LIMIT_FILE_COUNT") {
    return res.status(400).json({
      success: false,
      message: "Uploaded file count exceeds the maximum allowed limit",
    });
  }
  if (err?.code === "LIMIT_UNEXPECTED_FILE") {
    return res.status(400).json({
      success: false,
      message: "Unexpected file field in upload request",
    });
  }
  if (err?.type === "entity.too.large") {
    return res.status(413).json({
      success: false,
      message: "Request payload is too large",
    });
  }
  if (err?.type === "entity.parse.failed" || err instanceof SyntaxError) {
    return res.status(400).json({
      success: false,
      message: "Malformed JSON payload",
    });
  }

  const statusCode =
    Number.isInteger(err?.statusCode) && err.statusCode >= 400 && err.statusCode < 600
      ? err.statusCode
      : 500;

  if (statusCode >= 500) {
    logger.captureException(err, {
      requestId: req.requestId,
      method: req.method,
      route: req.path,
      statusCode,
    });
  }

  return res.status(statusCode).json({
    success: false,
    requestId: req.requestId,
    message:
      statusCode >= 500 && process.env.NODE_ENV === "production"
        ? "Internal server error"
        : statusCode < 500
          ? err.message || "Request rejected"
          : "Internal server error",
  });
});

// Process lifecycle & graceful shutdown management (Phase 14.4 + PR-03)
let activeHttpServer = null;
let shuttingDown = false;

const gracefulShutdown = async (signal, exitCode = 0) => {
  if (shuttingDown) return;
  shuttingDown = true;
  logger.info("SERVER_SHUTDOWN_START", { signal, exitCode });

  const forceTimer = setTimeout(() => {
    logger.error("SERVER_SHUTDOWN_FORCED", { signal, exitCode });
    process.exit(exitCode || 1);
  }, 10_000);
  if (typeof forceTimer.unref === "function") forceTimer.unref();

  try {
    stopReminderScheduler();
    await closeSocketServer();
    if (activeHttpServer) {
      await new Promise((resolve) => activeHttpServer.close(() => resolve()));
    }
    if (mongoose.connection.readyState !== 0) {
      await mongoose.connection.close();
    }
    logger.info("SERVER_SHUTDOWN_COMPLETE", { signal, exitCode });
    process.exit(exitCode);
  } catch (err) {
    logger.captureException(err, { phase: "gracefulShutdown", signal });
    process.exit(1);
  }
};

process.on("SIGTERM", () => {
  void gracefulShutdown("SIGTERM", 0);
});
process.on("SIGINT", () => {
  void gracefulShutdown("SIGINT", 0);
});
process.on("unhandledRejection", (reason) => {
  const err = reason instanceof Error ? reason : new Error(String(reason));
  logger.captureException(err, { phase: "unhandledRejection" });
  void gracefulShutdown("unhandledRejection", 1);
});
process.on("uncaughtException", (err) => {
  logger.captureException(err, { phase: "uncaughtException" });
  void gracefulShutdown("uncaughtException", 1);
});

// Start server after database connection
const startServer = async () => {
  try {
    await connectDB();

    const PORT = process.env.PORT || 5000;
    const httpServer = http.createServer(app);
    activeHttpServer = httpServer;

    // Phase 10.2: Attach single authenticated Socket.IO server
    initSocketServer(httpServer, {
      onMessageSend: sendMessageToConversation,
      onMessageRead: markConversationRead,
    });

    httpServer.listen(PORT, () => {
      logger.info("SERVER_STARTED", {
        port: Number(PORT),
        env: process.env.NODE_ENV || "development",
        trustProxy: app.get("trust proxy"),
      });
      // Phase 11.8: Idempotent upcoming-visit reminder sweep (every 15 min)
      startReminderScheduler();
    });
  } catch (error) {
    logger.captureException(error, { phase: "startServer" });
    process.exit(1);
  }
};

startServer();
