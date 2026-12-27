
const express = require("express");

const {
  getUserProfile,
  updateUserProfile,
  getBuyerPreferences,
  updateBuyerPreferences,
} = require("../controllers/userController");

const {
  authenticateUser,
} = require("../middleware/authMiddleware");

const {
  authorizeRoles,
} = require("../middleware/roleMiddleware");

const router = express.Router();

// GET /api/users/profile
router.get(
  "/profile",
  authenticateUser,
  getUserProfile
);

// PUT /api/users/profile
router.put(
  "/profile",
  authenticateUser,
  updateUserProfile
);

// GET /api/users/preferences (Buyer only – Phase 7.1)
router.get(
  "/preferences",
  authenticateUser,
  authorizeRoles("buyer"),
  getBuyerPreferences
);

// PUT /api/users/preferences (Buyer only – Phase 7.1)
router.put(
  "/preferences",
  authenticateUser,
  authorizeRoles("buyer"),
  updateBuyerPreferences
);

module.exports = router;
