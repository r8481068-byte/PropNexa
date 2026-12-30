
const User = require("../models/User");
const RefreshToken = require("../models/RefreshToken");
const { getRefreshCookieOptions } = require("../utils/cookieUtils");
const uploadToCloudinary = require("../utils/uploadToCloudinary");
const { isValidImageBuffer } = require("../utils/fileSecurity");
const {
  ALLOWED_PROPERTY_TYPES,
  ALLOWED_LISTING_TYPES,
  ALLOWED_FURNISHING_TYPES,
  MAX_AMENITIES_FILTER,
} = require("../services/propertySearchService");

const MAX_LOCATIONS = 15;
const MAX_LOCATION_LENGTH = 80;
const MAX_AMENITY_LENGTH = 50;
const MAX_BUDGET = 10000000000; // ₹1,000 crore upper sanity bound
const MAX_AREA = 1000000;

const hasUnsafeKeyChars = (str) =>
  str.includes("$") || str.includes("[") || str.includes("]");

const buildDefaultPreferences = () => ({
  preferredCities: [],
  preferredStates: [],
  preferredLocalities: [],
  listingType: "",
  minBudget: null,
  maxBudget: null,
  propertyTypes: [],
  bedrooms: null,
  bathrooms: null,
  furnishing: "",
  minArea: null,
  amenities: [],
  updatedAt: null,
});

const sanitizePreferencesOutput = (rawPrefs) => {
  const base = buildDefaultPreferences();
  if (!rawPrefs || typeof rawPrefs !== "object") return base;

  return {
    preferredCities: Array.isArray(rawPrefs.preferredCities)
      ? rawPrefs.preferredCities
      : [],
    preferredStates: Array.isArray(rawPrefs.preferredStates)
      ? rawPrefs.preferredStates
      : [],
    preferredLocalities: Array.isArray(rawPrefs.preferredLocalities)
      ? rawPrefs.preferredLocalities
      : [],
    listingType: rawPrefs.listingType || "",
    minBudget: rawPrefs.minBudget ?? null,
    maxBudget: rawPrefs.maxBudget ?? null,
    propertyTypes: Array.isArray(rawPrefs.propertyTypes)
      ? rawPrefs.propertyTypes
      : [],
    bedrooms: rawPrefs.bedrooms ?? null,
    bathrooms: rawPrefs.bathrooms ?? null,
    furnishing: rawPrefs.furnishing || "",
    minArea: rawPrefs.minArea ?? null,
    amenities: Array.isArray(rawPrefs.amenities) ? rawPrefs.amenities : [],
    updatedAt: rawPrefs.updatedAt || null,
  };
};

const hasAnyPreference = (prefs) =>
  Boolean(
    prefs.updatedAt ||
      prefs.preferredCities.length > 0 ||
      prefs.preferredStates.length > 0 ||
      prefs.preferredLocalities.length > 0 ||
      prefs.listingType ||
      prefs.minBudget !== null ||
      prefs.maxBudget !== null ||
      prefs.propertyTypes.length > 0 ||
      prefs.bedrooms !== null ||
      prefs.bathrooms !== null ||
      prefs.furnishing ||
      prefs.minArea !== null ||
      prefs.amenities.length > 0
  );

const validateStringArray = (value, fieldLabel, maxItems, maxLength) => {
  if (!Array.isArray(value)) {
    return { error: `${fieldLabel} must be an array of strings` };
  }
  if (value.length > maxItems) {
    return { error: `${fieldLabel} cannot exceed ${maxItems} items` };
  }

  const seen = new Set();
  const cleaned = [];

  for (const item of value) {
    if (typeof item !== "string") {
      return { error: `Each entry in ${fieldLabel} must be a string` };
    }
    const trimmed = item.trim();
    if (!trimmed) continue;
    if (hasUnsafeKeyChars(trimmed)) {
      return { error: `${fieldLabel} contains invalid characters` };
    }
    if (trimmed.length > maxLength) {
      return {
        error: `Each entry in ${fieldLabel} must be at most ${maxLength} characters`,
      };
    }
    const key = trimmed.toLowerCase();
    if (!seen.has(key)) {
      seen.add(key);
      cleaned.push(trimmed);
    }
  }

  return { value: cleaned };
};

const parseOptionalNumber = (value, fieldLabel, { integer = false, min = 0, max = MAX_BUDGET } = {}) => {
  if (value === undefined || value === null || value === "") {
    return { value: null };
  }

  if (typeof value === "boolean" || Array.isArray(value) || typeof value === "object") {
    return { error: `${fieldLabel} must be a valid number` };
  }

  const num = Number(value);
  if (!Number.isFinite(num)) {
    return { error: `${fieldLabel} must be a valid number` };
  }
  if (integer && !Number.isInteger(num)) {
    return { error: `${fieldLabel} must be a whole number` };
  }
  if (num < min) {
    return { error: `${fieldLabel} cannot be less than ${min}` };
  }
  if (num > max) {
    return { error: `${fieldLabel} cannot exceed ${max}` };
  }

  return { value: num };
};

// ========================================
// GET LOGGED-IN USER PROFILE
// ========================================

const getUserProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select(
      "-password"
    );

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Profile fetched successfully",
      user,
    });
  } catch (error) {
    console.error("Get Profile Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};


// ========================================
// UPDATE LOGGED-IN USER PROFILE
// ========================================

const updateUserProfile = async (req, res) => {
  try {
    const { name, phone, address } = req.body;

    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    // Update only allowed fields
    if (name !== undefined) {
      if (typeof name !== "string") {
        return res.status(400).json({
          success: false,
          message: "Name must be a string",
        });
      }

      const trimmedName = name.trim();

      if (trimmedName.length < 2 || trimmedName.length > 50) {
        return res.status(400).json({
          success: false,
          message: "Name must be between 2 and 50 characters",
        });
      }

      user.name = trimmedName;
    }

    if (phone !== undefined) {
      if (typeof phone !== "string") {
        return res.status(400).json({
          success: false,
          message: "Phone must be a string",
        });
      }

      const trimmedPhone = phone.trim();
      if (trimmedPhone.length > 25) {
        return res.status(400).json({
          success: false,
          message: "Phone number must be at most 25 characters",
        });
      }

      user.phone = trimmedPhone;
    }

    if (address !== undefined) {
      if (typeof address !== "string") {
        return res.status(400).json({
          success: false,
          message: "Address must be a string",
        });
      }

      const trimmedAddress = address.trim();
      if (trimmedAddress.length > 300) {
        return res.status(400).json({
          success: false,
          message: "Address must be at most 300 characters",
        });
      }

      user.address = trimmedAddress;
    }

    await user.save();

    const updatedUser = await User.findById(user._id).select(
      "-password"
    );

    return res.status(200).json({
      success: true,
      message: "Profile updated successfully",
      user: updatedUser,
    });
  } catch (error) {
    console.error("Update Profile Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

// ========================================
// GET LOGGED-IN BUYER PREFERENCES (Phase 7.1)
// ========================================

const getBuyerPreferences = async (req, res) => {
  try {
    const user = await User.findById(req.user._id).select("preferences").lean();

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    const preferences = sanitizePreferencesOutput(user.preferences);

    return res.status(200).json({
      success: true,
      message: "Preferences fetched successfully",
      preferences,
      hasPreferences: hasAnyPreference(preferences),
    });
  } catch (error) {
    console.error("Get Preferences Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

// ========================================
// CREATE / UPDATE BUYER PREFERENCES (Phase 7.1)
// ========================================

const updateBuyerPreferences = async (req, res) => {
  try {
    if (!req.body || typeof req.body !== "object" || Array.isArray(req.body)) {
      return res.status(400).json({
        success: false,
        message: "Invalid preferences payload",
      });
    }

    // Reject operator injection keys anywhere in top-level payload
    for (const key of Object.keys(req.body)) {
      if (hasUnsafeKeyChars(key)) {
        return res.status(400).json({
          success: false,
          message: "Invalid field name in preferences payload",
        });
      }
    }

    // Strictly derive identity from authenticated token — never trust req.body.userId
    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    const next = buildDefaultPreferences();
    const {
      preferredCities,
      preferredStates,
      preferredLocalities,
      listingType,
      minBudget,
      maxBudget,
      propertyTypes,
      bedrooms,
      bathrooms,
      furnishing,
      minArea,
      amenities,
    } = req.body;

    if (preferredCities !== undefined) {
      const check = validateStringArray(
        preferredCities,
        "preferredCities",
        MAX_LOCATIONS,
        MAX_LOCATION_LENGTH
      );
      if (check.error) {
        return res.status(400).json({ success: false, message: check.error });
      }
      next.preferredCities = check.value;
    }

    if (preferredStates !== undefined) {
      const check = validateStringArray(
        preferredStates,
        "preferredStates",
        MAX_LOCATIONS,
        MAX_LOCATION_LENGTH
      );
      if (check.error) {
        return res.status(400).json({ success: false, message: check.error });
      }
      next.preferredStates = check.value;
    }

    if (preferredLocalities !== undefined) {
      const check = validateStringArray(
        preferredLocalities,
        "preferredLocalities",
        MAX_LOCATIONS,
        MAX_LOCATION_LENGTH
      );
      if (check.error) {
        return res.status(400).json({ success: false, message: check.error });
      }
      next.preferredLocalities = check.value;
    }

    if (listingType !== undefined && listingType !== null && listingType !== "") {
      if (typeof listingType !== "string") {
        return res.status(400).json({
          success: false,
          message: "listingType must be a string",
        });
      }
      const normalizedListing = listingType.trim().toLowerCase();
      if (!ALLOWED_LISTING_TYPES.includes(normalizedListing)) {
        return res.status(400).json({
          success: false,
          message: "Invalid listing type. Must be sale or rent.",
        });
      }
      next.listingType = normalizedListing;
    }

    const minBudgetRes = parseOptionalNumber(minBudget, "minBudget", {
      min: 0,
      max: MAX_BUDGET,
    });
    if (minBudgetRes.error) {
      return res.status(400).json({ success: false, message: minBudgetRes.error });
    }
    next.minBudget = minBudgetRes.value;

    const maxBudgetRes = parseOptionalNumber(maxBudget, "maxBudget", {
      min: 0,
      max: MAX_BUDGET,
    });
    if (maxBudgetRes.error) {
      return res.status(400).json({ success: false, message: maxBudgetRes.error });
    }
    next.maxBudget = maxBudgetRes.value;

    if (
      next.minBudget !== null &&
      next.maxBudget !== null &&
      next.minBudget > next.maxBudget
    ) {
      return res.status(400).json({
        success: false,
        message: "Minimum budget cannot exceed maximum budget",
      });
    }

    if (propertyTypes !== undefined) {
      const check = validateStringArray(
        propertyTypes,
        "propertyTypes",
        ALLOWED_PROPERTY_TYPES.length,
        30
      );
      if (check.error) {
        return res.status(400).json({ success: false, message: check.error });
      }
      const normalizedTypes = [];
      for (const rawType of check.value) {
        const lower = rawType.toLowerCase();
        if (!ALLOWED_PROPERTY_TYPES.includes(lower)) {
          return res.status(400).json({
            success: false,
            message: `Invalid property type: ${rawType}`,
          });
        }
        if (!normalizedTypes.includes(lower)) {
          normalizedTypes.push(lower);
        }
      }
      next.propertyTypes = normalizedTypes;
    }

    const bedroomsRes = parseOptionalNumber(bedrooms, "bedrooms", {
      integer: true,
      min: 0,
      max: 50,
    });
    if (bedroomsRes.error) {
      return res.status(400).json({ success: false, message: bedroomsRes.error });
    }
    next.bedrooms = bedroomsRes.value;

    const bathroomsRes = parseOptionalNumber(bathrooms, "bathrooms", {
      integer: true,
      min: 0,
      max: 50,
    });
    if (bathroomsRes.error) {
      return res.status(400).json({ success: false, message: bathroomsRes.error });
    }
    next.bathrooms = bathroomsRes.value;

    if (furnishing !== undefined && furnishing !== null && furnishing !== "") {
      if (typeof furnishing !== "string") {
        return res.status(400).json({
          success: false,
          message: "furnishing must be a string",
        });
      }
      const normalizedFurnishing = furnishing.trim().toLowerCase();
      if (!ALLOWED_FURNISHING_TYPES.includes(normalizedFurnishing)) {
        return res.status(400).json({
          success: false,
          message:
            "Invalid furnishing preference. Must be furnished, semi-furnished, or unfurnished.",
        });
      }
      next.furnishing = normalizedFurnishing;
    }

    const minAreaRes = parseOptionalNumber(minArea, "minArea", {
      min: 0,
      max: MAX_AREA,
    });
    if (minAreaRes.error) {
      return res.status(400).json({ success: false, message: minAreaRes.error });
    }
    next.minArea = minAreaRes.value;

    if (amenities !== undefined) {
      const check = validateStringArray(
        amenities,
        "amenities",
        MAX_AMENITIES_FILTER,
        MAX_AMENITY_LENGTH
      );
      if (check.error) {
        return res.status(400).json({ success: false, message: check.error });
      }
      next.amenities = check.value;
    }

    next.updatedAt = new Date();
    user.preferences = next;
    await user.save();

    const saved = sanitizePreferencesOutput(user.preferences);

    return res.status(200).json({
      success: true,
      message: "Preferences saved successfully",
      preferences: saved,
      hasPreferences: hasAnyPreference(saved),
    });
  } catch (error) {
    console.error("Update Preferences Error:", error.message);

    if (error.name === "ValidationError" || error.name === "CastError") {
      return res.status(400).json({
        success: false,
        message: "Invalid preferences data",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

// ========================================
// UPLOAD LOGGED-IN USER PROFILE PHOTO
// ========================================

const uploadProfilePhoto = async (req, res) => {
  let uploaded = null;

  try {
    if (!req.file || !req.file.buffer) {
      return res.status(400).json({
        success: false,
        message: "Please select an image file to upload",
      });
    }

    if (!isValidImageBuffer(req.file.buffer)) {
      return res.status(400).json({
        success: false,
        message:
          "Uploaded file content is not a valid JPG, PNG, WEBP, or AVIF image",
      });
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    const previousPublicId = user.profileImage?.publicId || "";
    uploaded = await uploadToCloudinary.uploadImageBuffer(
      req.file.buffer,
      "propnexa/profiles"
    );

    user.profileImage = {
      url: uploaded.url,
      publicId: uploaded.publicId,
    };
    await user.save();

    if (previousPublicId && previousPublicId !== uploaded.publicId) {
      await uploadToCloudinary.destroyMedia(previousPublicId, "image").catch(() => {});
    }

    const updatedUser = await User.findById(user._id).select("-password");

    return res.status(200).json({
      success: true,
      message: "Profile photo updated successfully",
      user: updatedUser,
    });
  } catch (error) {
    if (uploaded?.publicId) {
      await uploadToCloudinary.destroyMedia(uploaded.publicId, "image").catch(() => {});
    }
    console.error("Upload Profile Photo Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to upload profile photo",
    });
  }
};

// ========================================
// REMOVE LOGGED-IN USER PROFILE PHOTO
// ========================================

const removeProfilePhoto = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    const previousPublicId = user.profileImage?.publicId || "";
    user.profileImage = { url: "", publicId: "" };
    await user.save();

    if (previousPublicId) {
      await uploadToCloudinary.destroyMedia(previousPublicId, "image").catch(() => {});
    }

    const updatedUser = await User.findById(user._id).select("-password");

    return res.status(200).json({
      success: true,
      message: "Profile photo removed successfully",
      user: updatedUser,
    });
  } catch (error) {
    console.error("Remove Profile Photo Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to remove profile photo",
    });
  }
};

// ========================================
// CHANGE LOGGED-IN USER PASSWORD
// ========================================

const changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword, confirmPassword } = req.body || {};

    if (!currentPassword || typeof currentPassword !== "string") {
      return res.status(400).json({
        success: false,
        message: "Current password is required",
      });
    }

    if (
      !newPassword ||
      typeof newPassword !== "string" ||
      newPassword.length < 8 ||
      newPassword.length > 128
    ) {
      return res.status(400).json({
        success: false,
        message: "New password must be between 8 and 128 characters",
      });
    }

    if (confirmPassword !== undefined && newPassword !== confirmPassword) {
      return res.status(400).json({
        success: false,
        message: "New password and confirmation do not match",
      });
    }

    if (currentPassword === newPassword) {
      return res.status(400).json({
        success: false,
        message: "New password must be different from your current password",
      });
    }

    const user = await User.findById(req.user._id).select("+password");
    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    const isMatch = await user.comparePassword(currentPassword);
    if (!isMatch) {
      return res.status(400).json({
        success: false,
        message: "Current password is incorrect",
      });
    }

    user.password = newPassword;
    await user.save();

    // Revoke all existing refresh tokens so prior sessions cannot silently refresh
    await RefreshToken.deleteMany({ user: user._id });
    res.clearCookie("refreshToken", getRefreshCookieOptions());

    return res.status(200).json({
      success: true,
      message: "Password updated successfully. Please sign in again on other devices.",
      sessionsRevoked: true,
    });
  } catch (error) {
    console.error("Change Password Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to update password",
    });
  }
};

module.exports = {
  getUserProfile,
  updateUserProfile,
  uploadProfilePhoto,
  removeProfilePhoto,
  changePassword,
  getBuyerPreferences,
  updateBuyerPreferences,
};
