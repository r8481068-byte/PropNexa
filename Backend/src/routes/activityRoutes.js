const express = require("express");
const { authenticateUser } = require("../middleware/authMiddleware");
const { authorizeRoles } = require("../middleware/roleMiddleware");
const {
  getRecentlyViewed,
  recordPropertyView,
  clearRecentlyViewed,
  getSearchHistory,
  recordSearch,
  clearSearchHistory,
  getActivityEvents,
  clearActivityEvents,
  clearAllActivity,
  getActivitySignals,
} = require("../controllers/activityController");

const router = express.Router();

// All buyer activity routes require authenticated buyer role
router.use(authenticateUser, authorizeRoles("buyer"));

router.get("/recently-viewed", getRecentlyViewed);
router.post("/recently-viewed", recordPropertyView);
router.delete("/recently-viewed", clearRecentlyViewed);

router.get("/search-history", getSearchHistory);
router.post("/search-history", recordSearch);
router.delete("/search-history", clearSearchHistory);

router.get("/events", getActivityEvents);
router.delete("/events", clearActivityEvents);

router.get("/signals", getActivitySignals);

router.delete("/", clearAllActivity);

module.exports = router;
