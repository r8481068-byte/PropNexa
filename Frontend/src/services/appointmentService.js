import api from "./api";

export const bookAppointment = async (payload) =>
  (await api.post("/appointments", payload)).data;

export const getMyAppointments = async (params = {}) =>
  (await api.get("/appointments/my", { params })).data;

export const getOwnerAppointments = async (params = {}) =>
  (await api.get("/appointments/owner", { params })).data;

export const getAdminAppointments = async (params = {}) =>
  (await api.get("/appointments/admin", { params })).data;

export const getAppointmentById = async (id) =>
  (await api.get(`/appointments/${id}`)).data;

export const confirmAppointment = async (id, ownerNotes = "") =>
  (await api.patch(`/appointments/${id}/confirm`, { ownerNotes })).data;

export const rejectAppointment = async (id, rejectionReason) =>
  (await api.patch(`/appointments/${id}/reject`, { rejectionReason })).data;

export const cancelAppointment = async (id, cancellationReason) =>
  (await api.patch(`/appointments/${id}/cancel`, { cancellationReason })).data;

export const requestReschedule = async (id, payload) =>
  (await api.patch(`/appointments/${id}/reschedule`, payload)).data;

export const respondToReschedule = async (id, payload) =>
  (await api.patch(`/appointments/${id}/reschedule/respond`, payload)).data;

export const updateAppointmentOutcome = async (id, status, ownerNotes = "") =>
  (await api.patch(`/appointments/${id}/outcome`, { status, ownerNotes })).data;
