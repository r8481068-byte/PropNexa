
const express = require("express");
const { rateLimit } = require("express-rate-limit");

const {
  getUserProfile,
  updateUserProfile,
  uploadProfilePhoto,
  removeProfilePhoto,
  changePassword,
  getBuyerPreferences,
  updateBuyerPreferences,
} = require("../controllers/userController");

const {
  authenticateUser,
} = require("../middleware/authMiddleware");

const {
  authorizeRoles,
} = require("../middleware/roleMiddleware");

const upload = require("../config/multer");

const router = express.Router();

const changePasswordLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many password change attempts. Please try again later.",
  },
});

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

// POST /api/users/profile-photo
router.post(
  "/profile-photo",
  authenticateUser,
  upload.profilePhotoUpload.single("photo"),
  uploadProfilePhoto
);

// DELETE /api/users/profile-photo
router.delete(
  "/profile-photo",
  authenticateUser,
  removeProfilePhoto
);

// PUT /api/users/change-password
router.put(
  "/change-password",
  authenticateUser,
  changePasswordLimiter,
  changePassword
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
