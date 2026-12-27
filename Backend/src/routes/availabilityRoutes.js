const express = require("express");
const { authenticateUser } = require("../middleware/authMiddleware");
const { authorizeRoles } = require("../middleware/roleMiddleware");
const {
  getMyAvailability,
  saveMyAvailability,
  createBlockedDate,
  deleteBlockedDate,
  getPropertyBookableDates,
  getPropertySlots,
} = require("../controllers/availabilityController");

const router = express.Router();

// Public approved-property slot discovery (never exposes buyer PII or owner private schedule details)
router.get("/property/:propertyId/dates", getPropertyBookableDates);
router.get("/property/:propertyId/slots", getPropertySlots);

// Owner-only schedule management
router.get("/me", authenticateUser, authorizeRoles("owner"), getMyAvailability);
router.put("/me", authenticateUser, authorizeRoles("owner"), saveMyAvailability);
router.post(
  "/me/blocked-dates",
  authenticateUser,
  authorizeRoles("owner"),
  createBlockedDate
);
router.delete(
  "/me/blocked-dates/:blockId",
  authenticateUser,
  authorizeRoles("owner"),
  deleteBlockedDate
);

module.exports = router;
