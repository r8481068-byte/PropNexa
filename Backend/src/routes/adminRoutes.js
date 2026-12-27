const express = require("express");
const { authenticateUser } = require("../middleware/authMiddleware");
const { authorizeRoles } = require("../middleware/roleMiddleware");
const { getMetricsSnapshot } = require("../utils/metrics");
const {
  getDashboardOverview,
  getRecentActivities,
  getAdminUsers,
  getAdminUserById,
  blockUser,
  unblockUser,
  getAdminProperties,
  getAdminPropertyById,
  adminApproveProperty,
  adminRejectProperty,
  adminRemoveProperty,
  getAdminInquiries,
  getAdminInquiryById,
  updateAdminInquiryStatus,
  getAdminReports,
  getAdminReportById,
  updateReportStatus,
  getUserAnalytics,
  getPropertyAnalytics,
  getInquiryAnalytics,
  getPopularAnalytics,
  getAuditLogs,
} = require("../controllers/adminController");

const router = express.Router();

// Every admin route strictly requires authenticated admin role
router.use(authenticateUser, authorizeRoles("admin"));

// 9.1 Dashboard Overview
router.get("/dashboard/overview", getDashboardOverview);
router.get("/dashboard/recent-activities", getRecentActivities);

// 9.2 User Management
router.get("/users", getAdminUsers);
router.get("/users/:id", getAdminUserById);
router.patch("/users/:id/block", blockUser);
router.patch("/users/:id/unblock", unblockUser);

// 9.3 Property Management
router.get("/properties", getAdminProperties);
router.get("/properties/:id", getAdminPropertyById);
router.patch("/properties/:id/approve", adminApproveProperty);
router.patch("/properties/:id/reject", adminRejectProperty);
router.patch("/properties/:id/remove", adminRemoveProperty);

// 9.4 Inquiry Management
router.get("/inquiries", getAdminInquiries);
router.get("/inquiries/:id", getAdminInquiryById);
router.patch("/inquiries/:id/status", updateAdminInquiryStatus);

// 9.5 Reports & Moderation
router.get("/reports", getAdminReports);
router.get("/reports/:id", getAdminReportById);
router.patch("/reports/:id/status", updateReportStatus);

// 9.6 Analytics & Insights
router.get("/analytics/users", getUserAnalytics);
router.get("/analytics/properties", getPropertyAnalytics);
router.get("/analytics/inquiries", getInquiryAnalytics);
router.get("/analytics/popular", getPopularAnalytics);

// 9.7 Immutable Audit Logs (read-only — no update/delete endpoints exposed)
router.get("/audit-logs", getAuditLogs);

// 14.11 Internal Runtime Metrics (Admin only, read-only, zero DB queries)
router.get("/metrics", (req, res) => {
  return res.status(200).json({
    success: true,
    metrics: getMetricsSnapshot(),
  });
});

module.exports = router;
