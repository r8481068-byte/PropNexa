
const mongoose = require("mongoose");
const { validationResult } = require("express-validator");

const Property = require("../models/Property");
const uploadToCloudinary = require("../utils/uploadToCloudinary");
const cloudinary = require("../config/cloudinary");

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

    // Upload images to Cloudinary
    if (req.files && req.files.length > 0) {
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

// @desc    Get all approved properties
// @route   GET /api/properties
// @access  Public

const getAllProperties = async (req, res) => {
  try {
    // Pagination
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);

    const limit = Math.min(
      50,
      Math.max(1, parseInt(req.query.limit, 10) || 10)
    );

    const skip = (page - 1) * limit;

    // Only approved properties are publicly visible
    const filter = {
      status: "approved",
    };

    const escapeRegex = (value) =>
      value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

    // Keyword search across core public listing fields
    if (typeof req.query.search === "string" && req.query.search.trim()) {
      const keyword = escapeRegex(req.query.search.trim().slice(0, 100));
      filter.$or = [
        { title: { $regex: keyword, $options: "i" } },
        { description: { $regex: keyword, $options: "i" } },
        { address: { $regex: keyword, $options: "i" } },
        { city: { $regex: keyword, $options: "i" } },
        { state: { $regex: keyword, $options: "i" } },
        { pincode: { $regex: keyword, $options: "i" } },
      ];
    }

    // City filter
    if (typeof req.query.city === "string" && req.query.city.trim()) {
      filter.city = {
        $regex: escapeRegex(req.query.city.trim().slice(0, 100)),
        $options: "i",
      };
    }

    // Property type filter
    if (typeof req.query.propertyType === "string" && req.query.propertyType.trim()) {
      filter.propertyType = req.query.propertyType.trim();
    }

    // Listing type filter
    if (typeof req.query.listingType === "string" && req.query.listingType.trim()) {
      filter.listingType = req.query.listingType.trim();
    }

    // Bedrooms filter (minimum BHK/bedrooms count)
    if (req.query.bedrooms !== undefined && req.query.bedrooms !== "") {
      const bedroomsNum = Number(req.query.bedrooms);
      if (!Number.isInteger(bedroomsNum) || bedroomsNum < 0 || bedroomsNum > 50) {
        return res.status(400).json({
          success: false,
          message: "Invalid bedrooms filter",
        });
      }
      filter.bedrooms = { $gte: bedroomsNum };
    }

    // Area range filters
    if (
      (req.query.minArea !== undefined && req.query.minArea !== "") ||
      (req.query.maxArea !== undefined && req.query.maxArea !== "")
    ) {
      filter.area = {};

      if (req.query.minArea !== undefined && req.query.minArea !== "") {
        filter.area.$gte = Number(req.query.minArea);
      }

      if (req.query.maxArea !== undefined && req.query.maxArea !== "") {
        filter.area.$lte = Number(req.query.maxArea);
      }

      if (
        (filter.area.$gte !== undefined &&
          (!Number.isFinite(filter.area.$gte) || filter.area.$gte < 0)) ||
        (filter.area.$lte !== undefined &&
          (!Number.isFinite(filter.area.$lte) || filter.area.$lte < 0))
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid area filter",
        });
      }

      if (
        filter.area.$gte !== undefined &&
        filter.area.$lte !== undefined &&
        filter.area.$gte > filter.area.$lte
      ) {
        return res.status(400).json({
          success: false,
          message: "Minimum area cannot exceed maximum area",
        });
      }
    }

    // Price filters
    if (req.query.minPrice || req.query.maxPrice) {
      filter.price = {};

      if (req.query.minPrice !== undefined && req.query.minPrice !== "") {
        filter.price.$gte = Number(req.query.minPrice);
      }

      if (req.query.maxPrice !== undefined && req.query.maxPrice !== "") {
        filter.price.$lte = Number(req.query.maxPrice);
      }

      if (
        (filter.price.$gte !== undefined &&
          (!Number.isFinite(filter.price.$gte) ||
            filter.price.$gte < 0)) ||
        (filter.price.$lte !== undefined &&
          (!Number.isFinite(filter.price.$lte) ||
            filter.price.$lte < 0))
      ) {
        return res.status(400).json({
          success: false,
          message: "Invalid price filter",
        });
      }

      if (
        filter.price.$gte !== undefined &&
        filter.price.$lte !== undefined &&
        filter.price.$gte > filter.price.$lte
      ) {
        return res.status(400).json({
          success: false,
          message: "Minimum price cannot exceed maximum price",
        });
      }
    }

    // Sorting
    const sortOptions = {
      newest: { createdAt: -1 },
      oldest: { createdAt: 1 },
      "price-low": { price: 1 },
      "price-high": { price: -1 },
    };

    const sort = sortOptions[req.query.sort] || sortOptions.newest;

    // Fetch properties and total count
    const [properties, totalProperties] = await Promise.all([
      Property.find(filter)
        .populate("owner", "name profileImage")
        .sort(sort)
        .skip(skip)
        .limit(limit)
        .lean(),

      Property.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      message: "Properties fetched successfully",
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

    // Find only approved properties
    const property = await Property.findOne({
      _id: id,
      status: "approved",
    })
      .populate("owner", "name profileImage")
      .lean();

    if (!property) {
      return res.status(404).json({
        success: false,
        message: "Property not found",
      });
    }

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
