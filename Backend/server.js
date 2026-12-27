require("dotenv").config();
const dns = require("node:dns");

dns.setServers(["8.8.8.8", "1.1.1.1"]);

const http = require("node:http");
const express = require("express");
const dotenv = require("dotenv");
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
const { initSocketServer } = require("./src/services/socketService");
const { startReminderScheduler } = require("./src/services/reminderService");
const {
  sendMessageToConversation,
  markConversationRead,
} = require("./src/services/chatService");

// Load environment variables
dotenv.config();

// Initialize Express
const app = express();



// Security middleware
app.use(helmet());

// Phase 12.5: Response compression (gzip/deflate for text & JSON APIs)
app.use(compression({ threshold: 1024 }));

// Phase 12.5: Lightweight server response-timing header
app.use((req, res, next) => {
  const startNs = process.hrtime.bigint();
  const originalEnd = res.end;
  res.end = function (...args) {
    if (!res.headersSent) {
      const durationMs = Number(process.hrtime.bigint() - startNs) / 1e6;
      res.setHeader("X-Response-Time", `${durationMs.toFixed(1)}ms`);
    }
    return originalEnd.apply(this, args);
  };
  next();
});

// CORS configuration
app.use(
  cors({
    origin: process.env.CLIENT_URL || "http://localhost:5173",
    credentials: true,
  })
);

// General middleware
app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());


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

app.use(["/api/auth/login", "/api/auth/register"], authStrictLimiter);
app.use("/api/auth", authGeneralLimiter, authRoutes);

app.use("/api", apiReadLimiter, apiWriteLimiter);
app.use("/api/users", userRoutes);
app.use("/api/properties", propertyRoutes);
app.use("/api/favorites", favoriteRoutes);
app.use("/api/inquiries", inquiryRoutes);
app.use("/api/activity", activityRoutes);
app.use("/api/ai", aiRoutes);
app.use("/api/recommendations", recommendationRoutes);
app.use("/api/comparisons", comparisonRoutes);
app.use("/api/estimations", estimationRoutes);
app.use("/api/admin", adminRoutes);
app.use("/api/reports", reportRoutes);
app.use("/api/notifications", notificationRoutes);
app.use("/api/conversations", conversationRoutes);
app.use("/api/availability", availabilityRoutes);
app.use("/api/appointments", appointmentRoutes);


// Health check route
app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "PropNexa Backend is running successfully!",
    status: "Healthy",
  });
});

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: "API route not found",
  });
});

// Start server after database connection
const startServer = async () => {
  try {
    await connectDB();

    const PORT = process.env.PORT || 5000;
    const httpServer = http.createServer(app);

    // Phase 10.2: Attach single authenticated Socket.IO server
    initSocketServer(httpServer, {
      onMessageSend: sendMessageToConversation,
      onMessageRead: markConversationRead,
    });

    httpServer.listen(PORT, () => {
      console.log(`PropNexa server running on port ${PORT}`);
      // Phase 11.8: Idempotent upcoming-visit reminder sweep (every 15 min)
      startReminderScheduler();
    });
  } catch (error) {
    console.error("Server startup failed:", error.message);
    process.exit(1);
  }
};

startServer();
