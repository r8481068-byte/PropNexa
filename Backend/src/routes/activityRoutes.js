const express = require("express");
const { authenticateUser } = require("../middleware/authMiddleware");
const {
  getRecentlyViewed,
  recordPropertyView,
  clearRecentlyViewed,
  getSearchHistory,
  recordSearch,
  clearSearchHistory,
} = require("../controllers/activityController");

const router = express.Router();

// All user activity routes require authentication
router.use(authenticateUser);

router.get("/recently-viewed", getRecentlyViewed);
router.post("/recently-viewed", recordPropertyView);
router.delete("/recently-viewed", clearRecentlyViewed);

router.get("/search-history", getSearchHistory);
router.post("/search-history", recordSearch);
router.delete("/search-history", clearSearchHistory);

module.exports = router;
