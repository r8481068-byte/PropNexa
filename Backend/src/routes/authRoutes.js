
const express = require("express");
const { body } = require("express-validator");

const {
  registerUser,
  loginUser,
  refreshAccessToken,
  logoutUser,
} = require("../controllers/authController");

const { authenticateUser } = require("../middleware/authMiddleware");
const { authorizeRoles } = require("../middleware/roleMiddleware");

const router = express.Router();

// ========================================
// PUBLIC AUTHENTICATION ROUTES
// ========================================

// POST /api/auth/register
router.post(
  "/register",
  [
    body("name")
      .trim()
      .isLength({ min: 2, max: 50 })
      .withMessage("Name must be between 2 and 50 characters"),

    body("email")
      .trim()
      .isEmail()
      .withMessage("Please enter a valid email"),

    body("password")
      .isLength({ min: 8 })
      .withMessage("Password must contain at least 8 characters"),

    body("phone")
      .optional()
      .trim(),

    body("role")
      .optional()
      .isIn(["buyer", "owner"])
      .withMessage("Role must be buyer or owner"),
  ],
  registerUser
);

// POST /api/auth/login
router.post(
  "/login",
  [
    body("email")
      .trim()
      .isEmail()
      .withMessage("Please enter a valid email"),

    body("password")
      .notEmpty()
      .withMessage("Password is required"),
  ],
  loginUser
);

// POST /api/auth/refresh
router.post("/refresh", refreshAccessToken);

// POST /api/auth/logout
router.post("/logout", logoutUser);


// ========================================
// PROTECTED USER ROUTES
// ========================================

// GET /api/auth/me
router.get(
  "/me",
  authenticateUser,
  (req, res) => {
    return res.status(200).json({
      success: true,
      message: "User profile fetched successfully",
      user: {
        id: req.user._id,
        name: req.user.name,
        email: req.user.email,
        role: req.user.role,
        isVerified: req.user.isVerified,
      },
    });
  }
);


// ========================================
// TEMPORARY AUTHENTICATION TEST ROUTES (DEVELOPMENT ONLY)
// ========================================

if (process.env.NODE_ENV === "development") {
  // GET /api/auth/protected-test
  router.get(
    "/protected-test",
    authenticateUser,
    (req, res) => {
      return res.status(200).json({
        success: true,
        message: "Authentication successful",
        user: {
          id: req.user._id,
          name: req.user.name,
          email: req.user.email,
          role: req.user.role,
        },
      });
    }
  );

  // Buyer-only route
  router.get(
    "/buyer-test",
    authenticateUser,
    authorizeRoles("buyer"),
    (req, res) => {
      return res.status(200).json({
        success: true,
        message: "Buyer access granted",
      });
    }
  );

  // Owner-only route
  router.get(
    "/owner-test",
    authenticateUser,
    authorizeRoles("owner"),
    (req, res) => {
      return res.status(200).json({
        success: true,
        message: "Owner access granted",
      });
    }
  );

  // Admin-only route
  router.get(
    "/admin-test",
    authenticateUser,
    authorizeRoles("admin"),
    (req, res) => {
      return res.status(200).json({
        success: true,
        message: "Admin access granted",
      });
    }
  );

  // Owner dashboard test
  router.get(
    "/owner-dashboard-test",
    authenticateUser,
    authorizeRoles("owner"),
    (req, res) => {
      return res.status(200).json({
        success: true,
        message: "Welcome to Owner Dashboard",
        owner: req.user.name,
      });
    }
  );
}

module.exports = router;
