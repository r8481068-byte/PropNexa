import api from "./api";

export const getMyAvailability = async () =>
  (await api.get("/availability/me")).data;

export const saveMyAvailability = async (payload) =>
  (await api.put("/availability/me", payload)).data;

export const addBlockedDate = async (payload) =>
  (await api.post("/availability/me/blocked-dates", payload)).data;

export const removeBlockedDate = async (blockId) =>
  (await api.delete(`/availability/me/blocked-dates/${blockId}`)).data;

export const getPropertyBookableDates = async (propertyId, days = 14) =>
  (await api.get(`/availability/property/${propertyId}/dates`, { params: { days } })).data;

export const getPropertySlots = async (propertyId, date, excludeAppointmentId = null) =>
  (
    await api.get(`/availability/property/${propertyId}/slots`, {
      params: {
        date,
        ...(excludeAppointmentId ? { excludeAppointmentId } : {}),
      },
    })
  ).data;
