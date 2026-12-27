import api from "./api";

// 9.1 Overview
export const getAdminOverview = async (params = {}) =>
  (await api.get("/admin/dashboard/overview", { params })).data;

export const getAdminRecentActivities = async () =>
  (await api.get("/admin/dashboard/recent-activities")).data;

// 9.2 Users
export const getAdminUsers = async (params = {}) =>
  (await api.get("/admin/users", { params })).data;

export const getAdminUserById = async (id) =>
  (await api.get(`/admin/users/${id}`)).data;

export const blockAdminUser = async (id, reason) =>
  (await api.patch(`/admin/users/${id}/block`, { reason })).data;

export const unblockAdminUser = async (id, reason) =>
  (await api.patch(`/admin/users/${id}/unblock`, { reason })).data;

// 9.3 Properties
export const getAdminProperties = async (params = {}) =>
  (await api.get("/admin/properties", { params })).data;

export const getAdminPropertyById = async (id) =>
  (await api.get(`/admin/properties/${id}`)).data;

export const adminApproveProperty = async (id) =>
  (await api.patch(`/admin/properties/${id}/approve`)).data;

export const adminRejectProperty = async (id, rejectionReason) =>
  (await api.patch(`/admin/properties/${id}/reject`, { rejectionReason })).data;

export const adminRemoveProperty = async (id, reason) =>
  (await api.patch(`/admin/properties/${id}/remove`, { reason })).data;

// 9.4 Inquiries
export const getAdminInquiries = async (params = {}) =>
  (await api.get("/admin/inquiries", { params })).data;

export const getAdminInquiryById = async (id) =>
  (await api.get(`/admin/inquiries/${id}`)).data;

export const updateAdminInquiryStatus = async (id, payload) =>
  (await api.patch(`/admin/inquiries/${id}/status`, payload)).data;

// 9.5 Reports & Moderation
export const submitReport = async (payload) =>
  (await api.post("/reports", payload)).data;

export const getAdminReports = async (params = {}) =>
  (await api.get("/admin/reports", { params })).data;

export const getAdminReportById = async (id) =>
  (await api.get(`/admin/reports/${id}`)).data;

export const updateAdminReportStatus = async (id, payload) =>
  (await api.patch(`/admin/reports/${id}/status`, payload)).data;

// 9.6 Analytics
export const getAdminUserAnalytics = async (params = {}) =>
  (await api.get("/admin/analytics/users", { params })).data;

export const getAdminPropertyAnalytics = async (params = {}) =>
  (await api.get("/admin/analytics/properties", { params })).data;

export const getAdminInquiryAnalytics = async (params = {}) =>
  (await api.get("/admin/analytics/inquiries", { params })).data;

export const getAdminPopularAnalytics = async (params = {}) =>
  (await api.get("/admin/analytics/popular", { params })).data;

// 9.7 Audit Logs
export const getAdminAuditLogs = async (params = {}) =>
  (await api.get("/admin/audit-logs", { params })).data;
