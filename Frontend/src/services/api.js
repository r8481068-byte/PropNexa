
import axios from "axios";

const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  headers: {
    "Content-Type": "application/json",
  },
  withCredentials: true,
});

// Auth endpoints that must never trigger a silent token refresh retry
const AUTH_BYPASS_PATHS = [
  "/auth/login",
  "/auth/register",
  "/auth/refresh",
  "/auth/logout",
];

let refreshPromise = null;
let authHandlers = {
  onTokenRefreshed: null,
  onAuthFailure: null,
};

export const configureAuthHandlers = ({
  onTokenRefreshed = null,
  onAuthFailure = null,
} = {}) => {
  authHandlers = { onTokenRefreshed, onAuthFailure };
  return () => {
    authHandlers = { onTokenRefreshed: null, onAuthFailure: null };
  };
};

const isBypassUrl = (url = "") => {
  const normalized = String(url).toLowerCase();
  return AUTH_BYPASS_PATHS.some((path) => normalized.includes(path));
};

const hasBearerHeader = (config) => {
  const header =
    config?.headers?.Authorization ??
    config?.headers?.authorization ??
    api.defaults.headers.common?.Authorization;
  return typeof header === "string" && header.startsWith("Bearer ");
};

const setRequestAuthHeader = (config, token) => {
  if (!config.headers) config.headers = {};
  if (typeof config.headers.set === "function") {
    config.headers.set("Authorization", `Bearer ${token}`);
  } else {
    config.headers.Authorization = `Bearer ${token}`;
  }
};

api.interceptors.response.use(
  (response) => response,
  async (error) => {
    const originalRequest = error?.config;
    const status = error?.response?.status;

    if (
      status !== 401 ||
      !originalRequest ||
      originalRequest._retry ||
      originalRequest._skipAuthRefresh ||
      isBypassUrl(originalRequest.url) ||
      !hasBearerHeader(originalRequest)
    ) {
      return Promise.reject(error);
    }

    originalRequest._retry = true;

    try {
      // Single-flight refresh: all concurrent 401 requests wait on one refresh call
      if (!refreshPromise) {
        refreshPromise = api
          .post("/auth/refresh", undefined, { _skipAuthRefresh: true })
          .then((res) => {
            const nextToken = res?.data?.accessToken;
            if (!nextToken || typeof nextToken !== "string") {
              throw new Error("Refresh response did not include an access token");
            }
            api.defaults.headers.common.Authorization = `Bearer ${nextToken}`;
            if (typeof authHandlers.onTokenRefreshed === "function") {
              authHandlers.onTokenRefreshed(nextToken);
            }
            return nextToken;
          })
          .catch((refreshErr) => {
            const refreshStatus = refreshErr?.response?.status;
            // Clear session only when refresh definitively fails (401/403 or invalid response)
            if (
              refreshStatus === 401 ||
              refreshStatus === 403 ||
              refreshErr?.message ===
                "Refresh response did not include an access token"
            ) {
              delete api.defaults.headers.common.Authorization;
              if (typeof authHandlers.onAuthFailure === "function") {
                authHandlers.onAuthFailure(refreshErr);
              }
            }
            throw refreshErr;
          })
          .finally(() => {
            refreshPromise = null;
          });
      }

      const freshToken = await refreshPromise;
      setRequestAuthHeader(originalRequest, freshToken);
      return api(originalRequest);
    } catch (refreshError) {
      return Promise.reject(refreshError);
    }
  }
);

export default api;