const mongoose = require("mongoose");
const Property = require("../models/Property");
const { estimatePropertyValue } = require("../services/estimationService");
const {
  ALLOWED_PROPERTY_TYPES,
  ALLOWED_LISTING_TYPES,
  ALLOWED_FURNISHING_TYPES,
} = require("../services/propertySearchService");

const ALLOWED_AREA_UNITS = ["sqft", "sqm", "sqyd"];

// @desc    Estimate indicative sale price or monthly rent for an approved property
// @route   GET /api/estimations/property/:propertyId
// @access  Public (approved properties only)
const getEstimationForProperty = async (req, res) => {
  try {
    const { propertyId } = req.params;

    if (!mongoose.isValidObjectId(propertyId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid property ID",
      });
    }

    const property = await Property.findOne({
      _id: propertyId,
      status: "approved",
      isRemoved: { $ne: true },
    })
      .select(
        "_id title propertyType listingType area areaUnit bedrooms bathrooms furnishing city state price"
      )
      .lean();

    if (!property) {
      return res.status(404).json({
        success: false,
        message: "Approved property not found",
      });
    }

    const estimation = await estimatePropertyValue(property);

    return res.status(200).json({
      success: true,
      message:
        estimation.status === "estimated"
          ? "Estimation generated successfully"
          : "Insufficient comparable data for estimation",
      property: {
        _id: property._id,
        title: property.title,
        listingType: property.listingType,
        propertyType: property.propertyType,
        city: property.city,
        state: property.state,
        listedPrice: property.price,
      },
      estimation,
    });
  } catch (error) {
    console.error("Get Property Estimation Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to generate property price estimation",
    });
  }
};

// @desc    Estimate indicative sale price or monthly rent from custom property specs
// @route   POST /api/estimations/estimate
// @access  Public
const estimateCustomProperty = async (req, res) => {
  try {
    const {
      city,
      state,
      propertyType,
      listingType,
      area,
      areaUnit = "sqft",
      bedrooms,
      bathrooms,
      furnishing = "unfurnished",
    } = req.body || {};

    if (!listingType || !ALLOWED_LISTING_TYPES.includes(String(listingType).trim().toLowerCase())) {
      return res.status(400).json({
        success: false,
        message: "listingType must be sale or rent",
      });
    }

    if (!propertyType || !ALLOWED_PROPERTY_TYPES.includes(String(propertyType).trim().toLowerCase())) {
      return res.status(400).json({
        success: false,
        message: "Invalid propertyType",
      });
    }

    const areaNum = Number(area);
    if (!Number.isFinite(areaNum) || areaNum <= 0 || areaNum > 1000000) {
      return res.status(400).json({
        success: false,
        message: "area must be a positive number",
      });
    }

    const unitNorm = String(areaUnit || "sqft").trim().toLowerCase();
    if (!ALLOWED_AREA_UNITS.includes(unitNorm)) {
      return res.status(400).json({
        success: false,
        message: "areaUnit must be sqft, sqm, or sqyd",
      });
    }

    if (
      (!city || typeof city !== "string" || !city.trim()) &&
      (!state || typeof state !== "string" || !state.trim())
    ) {
      return res.status(400).json({
        success: false,
        message: "At least city or state is required",
      });
    }

    const furnNorm = String(furnishing || "unfurnished").trim().toLowerCase();
    if (!ALLOWED_FURNISHING_TYPES.includes(furnNorm)) {
      return res.status(400).json({
        success: false,
        message: "Invalid furnishing value",
      });
    }

    const estimation = await estimatePropertyValue({
      city: typeof city === "string" ? city.trim() : "",
      state: typeof state === "string" ? state.trim() : "",
      propertyType: String(propertyType).trim().toLowerCase(),
      listingType: String(listingType).trim().toLowerCase(),
      area: areaNum,
      areaUnit: unitNorm,
      bedrooms: bedrooms !== undefined ? Number(bedrooms) : null,
      bathrooms: bathrooms !== undefined ? Number(bathrooms) : null,
      furnishing: furnNorm,
    });

    return res.status(200).json({
      success: true,
      message:
        estimation.status === "estimated"
          ? "Estimation generated successfully"
          : "Insufficient comparable data for estimation",
      estimation,
    });
  } catch (error) {
    console.error("Custom Estimation Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Failed to generate price estimation",
    });
  }
};

module.exports = {
  getEstimationForProperty,
  estimateCustomProperty,
};
