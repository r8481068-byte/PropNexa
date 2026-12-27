const express = require("express");
const { rateLimit } = require("express-rate-limit");
const { authenticateUser } = require("../middleware/authMiddleware");
const { submitReport } = require("../controllers/reportController");

const router = express.Router();

const reportLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 15,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many reports submitted. Please try again later.",
  },
});

router.post("/", authenticateUser, reportLimiter, submitReport);

module.exports = router;
