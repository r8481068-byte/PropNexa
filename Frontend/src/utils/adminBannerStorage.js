import defaultLuxuryBanner from "../assets/luxury-hero.jpg";

export const ADMIN_BANNER_STORAGE_KEY = "propnexa_admin_banner_v1";
export const ADMIN_BANNER_ALLOWED_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
];
export const ADMIN_BANNER_MAX_BYTES = 5 * 1024 * 1024; // 5 MB

export const getDefaultAdminBanner = () => defaultLuxuryBanner;

export const getSavedAdminBanner = () => {
  try {
    const stored = window.localStorage.getItem(ADMIN_BANNER_STORAGE_KEY);
    if (stored && stored.startsWith("data:image/")) {
      return stored;
    }
  } catch {
    // Ignore storage read errors in restricted browsing contexts
  }
  return defaultLuxuryBanner;
};

export const isCustomAdminBannerSaved = () => {
  try {
    const stored = window.localStorage.getItem(ADMIN_BANNER_STORAGE_KEY);
    return Boolean(stored && stored.startsWith("data:image/"));
  } catch {
    return false;
  }
};

export const saveAdminBannerLocal = (dataUrl) => {
  try {
    window.localStorage.setItem(ADMIN_BANNER_STORAGE_KEY, dataUrl);
    return { ok: true };
  } catch {
    return {
      ok: false,
      error:
        "Unable to save banner locally (browser storage quota may be exceeded). Try a smaller image.",
    };
  }
};

export const resetAdminBannerLocal = () => {
  try {
    window.localStorage.removeItem(ADMIN_BANNER_STORAGE_KEY);
  } catch {
    // Ignore storage errors
  }
  return defaultLuxuryBanner;
};
