
const mongoose = require("mongoose");
const { validationResult } = require("express-validator");

const Property = require("../models/Property");
const uploadToCloudinary = require("../utils/uploadToCloudinary");
const cloudinary = require("../config/cloudinary");
const { createAndEmitNotification } = require("../services/notificationService");
const {
  publicCache,
  buildCanonicalCacheKey,
  invalidatePublicPropertyCaches,
} = require("../utils/memoryCache");
const { isValidImageBuffer } = require("../utils/fileSecurity");
const {
  PropertySearchError,
  searchApprovedProperties,
} = require("../services/propertySearchService");

// Helper: Validate GeoJSON coordinates
const isValidCoordinates = (coordinates) => {
  return (
    Array.isArray(coordinates) &&
    coordinates.length === 2 &&
    Number.isFinite(Number(coordinates[0])) &&
    Number.isFinite(Number(coordinates[1])) &&
    Number(coordinates[0]) >= -180 &&
    Number(coordinates[0]) <= 180 &&
    Number(coordinates[1]) >= -90 &&
    Number(coordinates[1]) <= 90
  );
};

// @desc    Create a new property
// @route   POST /api/properties
// @access  Private - Owner only

const createProperty = async (req, res) => {
  const uploadedImages = [];

  try {
    const errors = validationResult(req);

    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: errors.array(),
      });
    }

    const {
      title,
      description,
      propertyType,
      listingType,
      price,
      area,
      areaUnit,
      bedrooms,
      bathrooms,
      balconies,
      furnishing,
      amenities,
      address,
      city,
      state,
      pincode,
      country,
      location,
    } = req.body;

    // Validate location
    if (!isValidCoordinates(location?.coordinates)) {
      return res.status(400).json({
        success: false,
        message: "Invalid location coordinates",
      });
    }

    // Phase 13.8: Validate actual image magic bytes before uploading to Cloudinary
    if (req.files && req.files.length > 0) {
      for (const file of req.files) {
        if (!isValidImageBuffer(file.buffer)) {
          return res.status(400).json({
            success: false,
            message: "Uploaded file content is not a valid JPG, PNG, WEBP, or AVIF image",
          });
        }
      }
      for (const file of req.files) {
        const image = await uploadToCloudinary(file.buffer);
        uploadedImages.push(image);
      }
    }

    // Create property in MongoDB
    const property = await Property.create({
      title,
      description,
      propertyType,
      listingType,
      price,
      area,
      areaUnit,
      bedrooms,
      bathrooms,
      balconies,
      furnishing,
      amenities,
      address,
      city,
      state,
      pincode,
      country,
      location: {
        type: "Point",
        coordinates: location.coordinates.map(Number),
      },
      images: uploadedImages,
      owner: req.user._id,
      status: "pending",
    });

    invalidatePublicPropertyCaches(property._id);

    return res.status(201).json({
      success: true,
      message:
        "Property created successfully. Waiting for admin approval.",
      property,
    });
  } catch (error) {
    console.error("Create Property Error:", error);

    // Cleanup uploaded images if property creation fails
    if (uploadedImages.length > 0) {
      await Promise.allSettled(
        uploadedImages.map((image) =>
          cloudinary.uploader.destroy(image.publicId)
        )
      );
    }

    if (
      error.name === "ValidationError" ||
      error.name === "CastError"
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid property data",
        errors: error.message,
      });
    }

    return res.status(500).json({
      success: false,
      message: "Failed to create property",
    });
  }
};

// @desc    Get all approved properties (delegates to shared Phase 5 search service)
// @route   GET /api/properties
// @access  Public

const getAllProperties = async (req, res) => {
  try {
    const cacheKey = buildCanonicalCacheKey("properties:list", req.query);
    const { value: payload, cacheStatus } = await publicCache.getOrLoad(
      cacheKey,
      async () => {
        const result = await searchApprovedProperties(req.query);
        return {
          success: true,
          message: "Properties fetched successfully",
          ...result,
        };
      },
      30_000
    );

    res.setHeader("X-Cache", cacheStatus);
    return res.status(200).json(payload);
  } catch (error) {
    if (error instanceof PropertySearchError) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message,
      });
    }

    console.error("Get All Properties Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch properties",
    });
  }
};

// @desc    Get single property details
// @route   GET /api/properties/:id
// @access  Public

const getSingleProperty = async (req, res) => {
  try {
    const { id } = req.params;

    // Validate MongoDB ObjectId
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid property ID",
      });
    }

    const cacheKey = `properties:detail:${id}`;
    const { value: property, cacheStatus } = await publicCache.getOrLoad(
      cacheKey,
      () =>
        Property.findOne({
          _id: id,
          status: "approved",
          isRemoved: { $ne: true },
        })
          .select("-rejectionReason")
          .populate("owner", "name profileImage")
          .lean(),
      30_000,
      { shouldCache: (val) => Boolean(val) }
    );

    if (!property) {
      return res.status(404).json({
        success: false,
        message: "Property not found",
      });
    }

    res.setHeader("X-Cache", cacheStatus);
    return res.status(200).json({
      success: true,
      message: "Property details fetched successfully",
      property,
    });
  } catch (error) {
    console.error("Get Single Property Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch property details",
    });
  }
};

// @desc    Update an existing property
// @route   PUT /api/properties/:id
// @access  Private - Property owner only

const updateProperty = async (req, res) => {
  try {
    // Property is already fetched and ownership is verified
    // by verifyPropertyOwnership middleware
    const property = req.property;

    if (!property) {
      return res.status(404).json({
        success: false,
        message: "Property not found",
      });
    }

    // Only allow these fields to be updated
    const allowedFields = [
      "title",
      "description",
      "propertyType",
      "listingType",
      "price",
      "area",
      "areaUnit",
      "bedrooms",
      "bathrooms",
      "balconies",
      "furnishing",
      "amenities",
      "address",
      "city",
      "state",
      "pincode",
      "country",
    ];

    for (const field of allowedFields) {
      if (req.body[field] !== undefined) {
        property[field] = req.body[field];
      }
    }

    // Handle location separately
    if (req.body.location !== undefined) {
      const coordinates = req.body.location?.coordinates;

      if (!isValidCoordinates(coordinates)) {
        return res.status(400).json({
          success: false,
          message: "Invalid location coordinates",
        });
      }

      property.location = {
        type: "Point",
        coordinates: coordinates.map(Number),
      };
    }

    // If an approved property is edited,
    // send it for admin approval again
    if (property.status === "approved") {
      property.status = "pending";
      property.rejectionReason = "";
    }

    // Save with Mongoose schema validation
    await property.save();
    invalidatePublicPropertyCaches(property._id);

    return res.status(200).json({
      success: true,
      message: "Property updated successfully",
      property,
    });
  } catch (error) {
    console.error("Update Property Error:", error);

    if (
      error.name === "ValidationError" ||
      error.name === "CastError"
    ) {
      return res.status(400).json({
        success: false,
        message: "Invalid property data",
        errors: error.message,
      });
    }

    return res.status(500).json({
      success: false,
      message: "Failed to update property",
    });
  }
};

// @desc    Delete a property
// @route   DELETE /api/properties/:id
// @access  Private - Property owner only

const deleteProperty = async (req, res) => {
  try {
    // Property is already fetched and ownership is verified
    // by verifyPropertyOwnership middleware
    const property = req.property;

    if (!property) {
      return res.status(404).json({
        success: false,
        message: "Property not found",
      });
    }

    // Delete property from MongoDB first
    await Property.findByIdAndDelete(property._id);
    invalidatePublicPropertyCaches(property._id);

    // Delete images from Cloudinary
    const imageDeletionResults = await Promise.allSettled(
      property.images.map((image) =>
        cloudinary.uploader.destroy(image.publicId)
      )
    );

    const failedDeletions = imageDeletionResults.filter(
      (result) =>
        result.status === "rejected" ||
        result.value?.result === "error"
    );

    return res.status(200).json({
      success: true,
      message: "Property deleted successfully",
      imageCleanup:
        failedDeletions.length === 0
          ? "All images deleted successfully"
          : "Property deleted, but some Cloudinary images may need cleanup",
    });
  } catch (error) {
    console.error("Delete Property Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to delete property",
    });
  }
};


// @desc    Get all pending properties for admin
// @route   GET /api/properties/admin/pending
// @access  Private - Admin only

const getPendingProperties = async (req, res) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);

    const limit = Math.min(
      50,
      Math.max(1, parseInt(req.query.limit, 10) || 10)
    );

    const skip = (page - 1) * limit;

    const filter = { status: "pending" };

    const [properties, totalProperties] = await Promise.all([
      Property.find(filter)
        .populate("owner", "name email profileImage")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),

      Property.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      message: "Pending properties fetched successfully",
      properties,
      pagination: {
        currentPage: page,
        totalPages: Math.ceil(totalProperties / limit),
        totalProperties,
        limit,
        hasNextPage: page * limit < totalProperties,
        hasPrevPage: page > 1,
      },
    });
  } catch (error) {
    console.error("Get Pending Properties Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch pending properties",
    });
  }
};

// @desc    Approve a pending property
// @route   PATCH /api/properties/admin/:id/approve
// @access  Private - Admin only

const approveProperty = async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid property ID",
      });
    }

    // Only pending properties can be approved
    const property = await Property.findOneAndUpdate(
      { _id: id, status: "pending" },
      {
        $set: {
          status: "approved",
          rejectionReason: "",
        },
      },
      {
        new: true,
        runValidators: true,
      }
    );

    if (!property) {
      const exists = await Property.exists({ _id: id });

      if (!exists) {
        return res.status(404).json({
          success: false,
          message: "Property not found",
        });
      }

      return res.status(409).json({
        success: false,
        message: "Only pending properties can be approved",
      });
    }

    invalidatePublicPropertyCaches(property._id);

    // Phase 10.1: Notify owner of approval (non-blocking)
    await createAndEmitNotification({
      userId: property.owner,
      title: "Property Approved",
      message: `Your listing "${property.title}" has been approved and is now live.`,
      type: "property_approved",
      category: "propertyApproval",
      relatedProperty: property._id,
    });

    return res.status(200).json({
      success: true,
      message: "Property approved successfully",
      property,
    });
  } catch (error) {
    console.error("Approve Property Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to approve property",
    });
  }
};

// @desc    Reject a pending property
// @route   PATCH /api/properties/admin/:id/reject
// @access  Private - Admin only

const rejectProperty = async (req, res) => {
  try {
    const { id } = req.params;
    const { rejectionReason } = req.body || {};

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid property ID",
      });
    }

    // Validate rejection reason
    if (
      typeof rejectionReason !== "string" ||
      !rejectionReason.trim() ||
      rejectionReason.trim().length > 500
    ) {
      return res.status(400).json({
        success: false,
        message: "Rejection reason is required and must be under 500 characters",
      });
    }

    // Only pending properties can be rejected
    const property = await Property.findOneAndUpdate(
      { _id: id, status: "pending" },
      {
        $set: {
          status: "rejected",
          rejectionReason: rejectionReason.trim(),
        },
      },
      {
        new: true,
        runValidators: true,
      }
    );

    if (!property) {
      const exists = await Property.exists({ _id: id });

      if (!exists) {
        return res.status(404).json({
          success: false,
          message: "Property not found",
        });
      }

      return res.status(409).json({
        success: false,
        message: "Only pending properties can be rejected",
      });
    }

    invalidatePublicPropertyCaches(property._id);

    // Phase 10.1: Notify owner of rejection (non-blocking)
    await createAndEmitNotification({
      userId: property.owner,
      title: "Property Rejected",
      message: `Your listing "${property.title}" was rejected. Reason: ${rejectionReason.trim()}`,
      type: "property_rejected",
      category: "propertyRejection",
      relatedProperty: property._id,
      metadata: { rejectionReason: rejectionReason.trim() },
    });

    return res.status(200).json({
      success: true,
      message: "Property rejected successfully",
      property,
    });
  } catch (error) {
    console.error("Reject Property Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to reject property",
    });
  }
};


module.exports = {
  createProperty,
  getAllProperties,
  getSingleProperty,
  updateProperty,
  deleteProperty,
  getPendingProperties,
  approveProperty,
  rejectProperty,
};
