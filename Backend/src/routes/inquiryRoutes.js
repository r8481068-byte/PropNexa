const express = require("express");
const { body } = require("express-validator");
const { authenticateUser } = require("../middleware/authMiddleware");
const { authorizeRoles } = require("../middleware/roleMiddleware");
const {
  createInquiry,
  getMyInquiries,
  getReceivedInquiries,
  updateInquiryStatus,
} = require("../controllers/inquiryController");

const router = express.Router();

const validateInquiry = [
  body("propertyId")
    .trim()
    .notEmpty()
    .withMessage("Property ID is required"),
  body("name")
    .trim()
    .isLength({ min: 2, max: 100 })
    .withMessage("Name must be between 2 and 100 characters"),
  body("email")
    .trim()
    .isEmail()
    .withMessage("Please enter a valid email address"),
  body("phone")
    .trim()
    .matches(/^[0-9+\-\s()]{7,20}$/)
    .withMessage("Please enter a valid phone number"),
  body("message")
    .trim()
    .isLength({ min: 10, max: 1000 })
    .withMessage("Message must be between 10 and 1000 characters"),
];

router.post(
  "/",
  authenticateUser,
  authorizeRoles("buyer"),
  validateInquiry,
  createInquiry
);

router.get(
  "/my",
  authenticateUser,
  authorizeRoles("buyer"),
  getMyInquiries
);

router.get(
  "/received",
  authenticateUser,
  authorizeRoles("owner"),
  getReceivedInquiries
);

router.patch(
  "/:id/status",
  authenticateUser,
  authorizeRoles("owner"),
  updateInquiryStatus
);

module.exports = router;
