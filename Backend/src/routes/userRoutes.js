
const express = require("express");

const {
  getUserProfile,
  updateUserProfile,
} = require("../controllers/userController");

const {
  authenticateUser,
} = require("../middleware/authMiddleware");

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

module.exports = router;
