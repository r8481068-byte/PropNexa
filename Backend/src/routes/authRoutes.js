const express = require("express");
const { body } = require("express-validator");

const { registerUser } = require("../controllers/authController");

const router = express.Router();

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

module.exports = router;