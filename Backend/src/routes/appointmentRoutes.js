const express = require("express");
const { rateLimit } = require("express-rate-limit");
const { authenticateUser } = require("../middleware/authMiddleware");
const { authorizeRoles } = require("../middleware/roleMiddleware");
const {
  bookAppointment,
  getMyAppointments,
  getOwnerAppointments,
  getAdminAppointments,
  getAppointmentById,
  acceptAppointment,
  declineAppointment,
  cancelBooking,
  submitReschedule,
  handleRescheduleResponse,
  updateAppointmentOutcome,
} = require("../controllers/appointmentController");

const router = express.Router();

const bookingLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 40,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many booking requests. Please try again later.",
  },
});

router.use(authenticateUser);

// Buyer booking & list
router.post("/", authorizeRoles("buyer"), bookingLimiter, bookAppointment);
router.get("/my", authorizeRoles("buyer"), getMyAppointments);

// Owner list
router.get("/owner", authorizeRoles("owner"), getOwnerAppointments);

// Admin read-only list
router.get("/admin", authorizeRoles("admin"), getAdminAppointments);

// Participant or Admin read-only detail
router.get("/:id", getAppointmentById);

// Lifecycle actions (state transitions enforced server-side)
router.patch("/:id/confirm", authorizeRoles("owner"), bookingLimiter, acceptAppointment);
router.patch("/:id/reject", authorizeRoles("owner"), bookingLimiter, declineAppointment);
router.patch("/:id/outcome", authorizeRoles("owner"), bookingLimiter, updateAppointmentOutcome);
router.patch("/:id/cancel", bookingLimiter, cancelBooking);
router.patch("/:id/reschedule", bookingLimiter, submitReschedule);
router.patch("/:id/reschedule/respond", bookingLimiter, handleRescheduleResponse);

module.exports = router;
