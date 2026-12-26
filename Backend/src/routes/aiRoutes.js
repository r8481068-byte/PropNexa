const express = require("express");
const { rateLimit } = require("express-rate-limit");
const { aiSearch, aiRefine } = require("../controllers/aiSearchController");

const router = express.Router();

// Dedicated limiter to protect Gemini API quota from abuse
const aiSearchLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 40,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many AI search requests. Please try again in a few minutes.",
  },
});

router.use(aiSearchLimiter);

// POST /api/ai/search
router.post("/search", aiSearch);

// POST /api/ai/refine
router.post("/refine", aiRefine);

module.exports = router;
