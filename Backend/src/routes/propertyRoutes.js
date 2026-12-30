
const express = require("express");
const { rateLimit } = require("express-rate-limit");
const { body, validationResult } = require("express-validator");

const {
  createProperty,
  getAllProperties,
  getSingleProperty,
  getOwnerProperties,
  getOwnerSingleProperty,
  getOwnerAnalytics,
  updateProperty,
  deleteProperty,
  getPendingProperties,
} = require("../controllers/propertyController");
const {
  adminApproveProperty,
  adminRejectProperty,
} = require("../controllers/adminController");

const { authenticateUser } = require("../middleware/authMiddleware");
const { authorizeRoles } = require("../middleware/roleMiddleware");
const upload = require("../config/multer");

const {
  verifyPropertyOwnership,
} = require("../middleware/propertyOwnershipMiddleware");

const router = express.Router();

const propertyCreateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 20,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many property creation requests. Please try again later.",
  },
});

// ==========================================
// NORMALIZE POSTMAN FORM-DATA
// ==========================================

const normalizePropertyFormData = (req, res, next) => {
  try {
    const jsonFields = [
      "location",
      "amenities",
      "details",
      "pricing",
      "existingImages",
      "existingVideos",
    ];

    for (const field of jsonFields) {
      if (typeof req.body[field] === "string" && req.body[field].trim() !== "") {
        req.body[field] = JSON.parse(req.body[field]);
      } else if (typeof req.body[field] === "string" && req.body[field].trim() === "") {
        delete req.body[field];
      }
    }

    next();
  } catch (error) {
    return res.status(400).json({
      success: false,
      message: "Invalid JSON in property form data",
    });
  }
};

// ==========================================
// PROPERTY VALIDATION
// ==========================================

const validateProperty = [
  body("title")
    .trim()
    .isLength({ min: 5, max: 150 })
    .withMessage("Title must be between 5 and 150 characters"),

  body("description")
    .trim()
    .isLength({ min: 20, max: 3000 })
    .withMessage("Description must be between 20 and 3000 characters"),

  body("propertyType")
    .isIn([
      "apartment",
      "house",
      "villa",
      "plot",
      "commercial",
      "office",
      "studio",
    ])
    .withMessage("Invalid property type"),

  body("listingType")
    .isIn(["sale", "rent"])
    .withMessage("Listing type must be sale or rent"),

  body("price")
    .isFloat({ min: 1 })
    .withMessage("Price must be greater than 0")
    .toFloat(),

  body("area")
    .isFloat({ min: 1 })
    .withMessage("Area must be greater than 0")
    .toFloat(),

  body("areaUnit")
    .optional()
    .isIn(["sqft", "sqm", "sqyd"])
    .withMessage("Invalid area unit"),

  body("bedrooms")
    .optional()
    .isInt({ min: 0 })
    .withMessage("Bedrooms must be a non-negative integer")
    .toInt(),

  body("bathrooms")
    .optional()
    .isInt({ min: 0 })
    .withMessage("Bathrooms must be a non-negative integer")
    .toInt(),

  body("balconies")
    .optional()
    .isInt({ min: 0 })
    .withMessage("Balconies must be a non-negative integer")
    .toInt(),

  body("furnishing")
    .optional()
    .isIn(["furnished", "semi-furnished", "unfurnished"])
    .withMessage("Invalid furnishing type"),

  body("amenities")
    .optional()
    .isArray()
    .withMessage("Amenities must be an array"),

  body("amenities.*")
    .optional()
    .isString()
    .withMessage("Each amenity must be a string")
    .trim(),

  body("address")
    .trim()
    .notEmpty()
    .withMessage("Address is required"),

  body("city")
    .trim()
    .notEmpty()
    .withMessage("City is required"),

  body("state")
    .trim()
    .notEmpty()
    .withMessage("State is required"),

  body("pincode")
    .trim()
    .notEmpty()
    .withMessage("Pincode is required"),

  body("country")
    .optional()
    .trim()
    .notEmpty(),

  body("propertySubtype")
    .optional()
    .isString()
    .trim()
    .isLength({ max: 60 })
    .withMessage("Property category subtype must be at most 60 characters"),

  body("district")
    .optional()
    .isString()
    .trim()
    .isLength({ max: 100 })
    .withMessage("District must be at most 100 characters"),

  // Optional GeoJSON coordinates (never require fake coordinates)
  body("location.coordinates")
    .optional({ nullable: true })
    .isArray({ min: 2, max: 2 })
    .withMessage("Coordinates must contain longitude and latitude")
    .bail()
    .custom((coordinates) => {
      const [longitude, latitude] = coordinates;

      const lng = Number(longitude);
      const lat = Number(latitude);

      if (
        !Number.isFinite(lng) ||
        !Number.isFinite(lat) ||
        lng < -180 ||
        lng > 180 ||
        lat < -90 ||
        lat > 90
      ) {
        throw new Error("Invalid longitude or latitude");
      }

      return true;
    }),
];

// Optional-field validation for PUT /api/properties/:id (consistent with POST rules)
const validatePropertyUpdate = [
  body("title")
    .optional()
    .trim()
    .isLength({ min: 5, max: 150 })
    .withMessage("Title must be between 5 and 150 characters"),

  body("description")
    .optional()
    .trim()
    .isLength({ min: 20, max: 3000 })
    .withMessage("Description must be between 20 and 3000 characters"),

  body("propertyType")
    .optional()
    .isIn([
      "apartment",
      "house",
      "villa",
      "plot",
      "commercial",
      "office",
      "studio",
    ])
    .withMessage("Invalid property type"),

  body("listingType")
    .optional()
    .isIn(["sale", "rent"])
    .withMessage("Listing type must be sale or rent"),

  body("price")
    .optional()
    .isFloat({ min: 1 })
    .withMessage("Price must be greater than 0")
    .toFloat(),

  body("area")
    .optional()
    .isFloat({ min: 1 })
    .withMessage("Area must be greater than 0")
    .toFloat(),

  body("areaUnit")
    .optional()
    .isIn(["sqft", "sqm", "sqyd"])
    .withMessage("Invalid area unit"),

  body("bedrooms")
    .optional()
    .isInt({ min: 0 })
    .withMessage("Bedrooms must be a non-negative integer")
    .toInt(),

  body("bathrooms")
    .optional()
    .isInt({ min: 0 })
    .withMessage("Bathrooms must be a non-negative integer")
    .toInt(),

  body("balconies")
    .optional()
    .isInt({ min: 0 })
    .withMessage("Balconies must be a non-negative integer")
    .toInt(),

  body("furnishing")
    .optional()
    .isIn(["furnished", "semi-furnished", "unfurnished"])
    .withMessage("Invalid furnishing type"),

  body("amenities")
    .optional()
    .isArray()
    .withMessage("Amenities must be an array"),

  body("amenities.*")
    .optional()
    .isString()
    .withMessage("Each amenity must be a string")
    .trim(),

  body("address")
    .optional()
    .trim()
    .notEmpty()
    .withMessage("Address cannot be empty"),

  body("city")
    .optional()
    .trim()
    .notEmpty()
    .withMessage("City cannot be empty"),

  body("state")
    .optional()
    .trim()
    .notEmpty()
    .withMessage("State cannot be empty"),

  body("pincode")
    .optional()
    .trim()
    .notEmpty()
    .withMessage("Pincode cannot be empty"),

  body("country")
    .optional()
    .trim()
    .notEmpty(),

  body("propertySubtype")
    .optional()
    .isString()
    .trim()
    .isLength({ max: 60 })
    .withMessage("Property category subtype must be at most 60 characters"),

  body("district")
    .optional()
    .isString()
    .trim()
    .isLength({ max: 100 })
    .withMessage("District must be at most 100 characters"),

  body("location.coordinates")
    .optional({ nullable: true })
    .isArray({ min: 2, max: 2 })
    .withMessage("Coordinates must contain longitude and latitude")
    .bail()
    .custom((coordinates) => {
      const [longitude, latitude] = coordinates;
      const lng = Number(longitude);
      const lat = Number(latitude);
      if (
        !Number.isFinite(lng) ||
        !Number.isFinite(lat) ||
        lng < -180 ||
        lng > 180 ||
        lat < -90 ||
        lat > 90
      ) {
        throw new Error("Invalid longitude or latitude");
      }
      return true;
    }),
];

// ==========================================
// VALIDATION ERROR HANDLER
// ==========================================

const checkValidation = (req, res, next) => {
  const errors = validationResult(req);

  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: "Validation failed",
      errors: errors.array(),
    });
  }

  next();
};

// ==========================================
// CREATE PROPERTY API
// ==========================================

router.post(
  "/",
  authenticateUser,
  authorizeRoles("owner"),
  propertyCreateLimiter,
  upload.propertyMediaUpload.fields([
    { name: "images", maxCount: 20 },
    { name: "videos", maxCount: 2 },
  ]),
  upload.cleanupTempFilesOnComplete,
  normalizePropertyFormData,
  validateProperty,
  checkValidation,
  createProperty
);

// ==========================================
// GET ALL APPROVED PROPERTIES API
// ==========================================

router.get("/", getAllProperties);

// ==========================================
// OWNER SCOPED PROPERTY APIS (registered before /:id)
// ==========================================

router.get(
  "/owner/my",
  authenticateUser,
  authorizeRoles("owner"),
  getOwnerProperties
);

router.get(
  "/owner/analytics",
  authenticateUser,
  authorizeRoles("owner"),
  getOwnerAnalytics
);

router.get(
  "/owner/:id",
  authenticateUser,
  authorizeRoles("owner"),
  verifyPropertyOwnership,
  getOwnerSingleProperty
);

// ==========================================
// ADMIN PROPERTY VERIFICATION APIS
// ==========================================

// Admin: Get pending properties (registered before /:id to avoid route conflicts)
router.get(
  "/admin/pending",
  authenticateUser,
  authorizeRoles("admin"),
  getPendingProperties
);

// Admin: Approve property (delegates to unified Admin controller with AuditLog + verificationHistory)
router.patch(
  "/admin/:id/approve",
  authenticateUser,
  authorizeRoles("admin"),
  adminApproveProperty
);

// Admin: Reject property (delegates to unified Admin controller with AuditLog + verificationHistory)
router.patch(
  "/admin/:id/reject",
  authenticateUser,
  authorizeRoles("admin"),
  adminRejectProperty
);

// GET /api/properties/:id
router.get("/:id", getSingleProperty);

// PUT /api/properties/:id
router.put(
  "/:id",
  authenticateUser,
  authorizeRoles("owner"),
  verifyPropertyOwnership,
  upload.propertyMediaUpload.fields([
    { name: "images", maxCount: 20 },
    { name: "videos", maxCount: 2 },
  ]),
  upload.cleanupTempFilesOnComplete,
  normalizePropertyFormData,
  validatePropertyUpdate,
  checkValidation,
  updateProperty
);

// DELETE /api/properties/:id
router.delete(
  "/:id",
  authenticateUser,
  authorizeRoles("owner"),
  verifyPropertyOwnership,
  deleteProperty
);

// ==========================================
// EXPORT ROUTER
// ==========================================

module.exports = router;
