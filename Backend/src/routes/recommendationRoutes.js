const express = require("express");
const { authenticateUser } = require("../middleware/authMiddleware");
const { authorizeRoles } = require("../middleware/roleMiddleware");
const {
  getForYou,
  getSimilar,
  getTrending,
  getMyFeedback,
  submitFeedback,
  updateFeedback,
  removeFeedback,
} = require("../controllers/recommendationController");

const router = express.Router();

// Public approved-only recommendation endpoints
router.get("/similar/:propertyId", getSimilar);
router.get("/trending", getTrending);

// Buyer-only personalized recommendation & feedback endpoints
router.get("/for-you", authenticateUser, authorizeRoles("buyer"), getForYou);
router.get("/feedback", authenticateUser, authorizeRoles("buyer"), getMyFeedback);
router.post("/feedback", authenticateUser, authorizeRoles("buyer"), submitFeedback);
router.patch(
  "/feedback/:propertyId",
  authenticateUser,
  authorizeRoles("buyer"),
  updateFeedback
);
router.delete(
  "/feedback/:propertyId",
  authenticateUser,
  authorizeRoles("buyer"),
  removeFeedback
);

module.exports = router;
