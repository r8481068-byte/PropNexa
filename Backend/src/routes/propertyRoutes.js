
const express = require("express");
const { rateLimit } = require("express-rate-limit");
const { body, validationResult } = require("express-validator");

const {
  createProperty,
  getAllProperties,
  getSingleProperty,
  updateProperty,
  deleteProperty,
  getPendingProperties,
  approveProperty,
  rejectProperty,
} = require("../controllers/propertyController");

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
    // Parse location JSON string
    if (typeof req.body.location === "string") {
      req.body.location = JSON.parse(req.body.location);
    }

    // Parse amenities JSON string
    if (typeof req.body.amenities === "string") {
      req.body.amenities = JSON.parse(req.body.amenities);
    }

    next();
  } catch (error) {
    return res.status(400).json({
      success: false,
      message: "Invalid JSON in location or amenities field",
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

  // Validate GeoJSON coordinates
  body("location.coordinates")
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
  upload.array("images", 5),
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
// ADMIN PROPERTY VERIFICATION APIS
// ==========================================

// Admin: Get pending properties (registered before /:id to avoid route conflicts)
router.get(
  "/admin/pending",
  authenticateUser,
  authorizeRoles("admin"),
  getPendingProperties
);

// Admin: Approve property
router.patch(
  "/admin/:id/approve",
  authenticateUser,
  authorizeRoles("admin"),
  approveProperty
);

// Admin: Reject property
router.patch(
  "/admin/:id/reject",
  authenticateUser,
  authorizeRoles("admin"),
  rejectProperty
);

// GET /api/properties/:id
router.get("/:id", getSingleProperty);

// PUT /api/properties/:id
router.put(
  "/:id",
  authenticateUser,
  authorizeRoles("owner"),
  verifyPropertyOwnership,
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
