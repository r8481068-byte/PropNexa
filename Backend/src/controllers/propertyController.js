
const mongoose = require("mongoose");
const { validationResult } = require("express-validator");

const Property = require("../models/Property");
const Inquiry = require("../models/Inquiry");
const UserActivity = require("../models/UserActivity");
const uploadToCloudinary = require("../utils/uploadToCloudinary");
const { createAndEmitNotification } = require("../services/notificationService");
const {
  publicCache,
  buildCanonicalCacheKey,
  invalidatePublicPropertyCaches,
} = require("../utils/memoryCache");
const {
  isValidImageBuffer,
  isValidImageFile,
  isValidVideoBuffer,
  isValidVideoFile,
} = require("../utils/fileSecurity");
const uploadConfig = require("../config/multer");
const {
  PropertySearchError,
  searchApprovedProperties,
} = require("../services/propertySearchService");

const MAX_PROPERTY_IMAGES = 20;
const MAX_PROPERTY_VIDEOS = 2;
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_VIDEO_BYTES = 50 * 1024 * 1024;

const escapeRegex = (value) =>
  String(value).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const extractUploadedMedia = (files) => {
  if (Array.isArray(files)) {
    return { imageFiles: files, videoFiles: [] };
  }
  if (files && typeof files === "object") {
    return {
      imageFiles: Array.isArray(files.images) ? files.images : [],
      videoFiles: Array.isArray(files.videos) ? files.videos : [],
    };
  }
  return { imageFiles: [], videoFiles: [] };
};

const toOptionalNumber = (value) => {
  if (value === undefined || value === null || value === "") return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
};

const sanitizeDetailsInput = (raw) => {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  return {
    carpetArea: toOptionalNumber(raw.carpetArea),
    floorNumber: toOptionalNumber(raw.floorNumber),
    totalFloors: toOptionalNumber(raw.totalFloors),
    parking: typeof raw.parking === "string" ? raw.parking.trim().slice(0, 80) : "",
    plotFacing: typeof raw.plotFacing === "string" ? raw.plotFacing.trim().slice(0, 40) : "",
    roadWidth: typeof raw.roadWidth === "string" ? raw.roadWidth.trim().slice(0, 60) : "",
    cornerPlot: raw.cornerPlot === true || raw.cornerPlot === "true",
    boundaryWall: raw.boundaryWall === true || raw.boundaryWall === "true",
    landApprovalDetails:
      typeof raw.landApprovalDetails === "string"
        ? raw.landApprovalDetails.trim().slice(0, 500)
        : "",
    commercialSubtype:
      typeof raw.commercialSubtype === "string"
        ? raw.commercialSubtype.trim().slice(0, 60)
        : "",
    washrooms: toOptionalNumber(raw.washrooms),
    suitableBusinessType:
      typeof raw.suitableBusinessType === "string"
        ? raw.suitableBusinessType.trim().slice(0, 200)
        : "",
  };
};

const sanitizePricingInput = (raw) => {
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return undefined;
  return {
    securityDeposit: toOptionalNumber(raw.securityDeposit),
    maintenanceCharges: toOptionalNumber(raw.maintenanceCharges),
  };
};

const moveCoverToFront = (images, coverIndex) => {
  if (!Array.isArray(images) || images.length <= 1) return images;
  const idx = Number.parseInt(coverIndex, 10);
  if (!Number.isInteger(idx) || idx <= 0 || idx >= images.length) return images;
  const next = [...images];
  const [chosen] = next.splice(idx, 1);
  next.unshift(chosen);
  return next;
};

const validateUploadedImageFile = (file) =>
  file?.path
    ? isValidImageFile(file.path)
    : isValidImageBuffer(file?.buffer);

const validateUploadedVideoFile = (file) =>
  file?.path
    ? isValidVideoFile(file.path)
    : isValidVideoBuffer(file?.buffer);

const uploadImageAsset = (file, folder = "propnexa/properties") =>
  file?.path
    ? uploadToCloudinary.uploadImageFile(file.path, folder)
    : uploadToCloudinary.uploadImageBuffer(file.buffer, folder);

const uploadVideoAsset = (file, folder = "propnexa/properties/videos") =>
  file?.path
    ? uploadToCloudinary.uploadVideoFile(file.path, folder)
    : uploadToCloudinary.uploadVideoBuffer(file.buffer, folder);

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
  const uploadedVideos = [];

  try {
    const errors = validationResult(req);

    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: errors.array()[0]?.msg || "Validation failed",
        errors: errors.array(),
      });
    }

    const {
      title,
      description,
      propertyType,
      propertySubtype,
      listingType,
      price,
      area,
      areaUnit,
      bedrooms,
      bathrooms,
      balconies,
      furnishing,
      amenities,
      details,
      pricing,
      address,
      district,
      city,
      state,
      pincode,
      country,
      location,
      coverImageIndex,
    } = req.body;

    // Validate optional coordinates (never store fake coordinates)
    let normalizedLocation;
    if (
      location !== undefined &&
      location !== null &&
      Array.isArray(location?.coordinates) &&
      location.coordinates.length > 0
    ) {
      if (!isValidCoordinates(location.coordinates)) {
        return res.status(400).json({
          success: false,
          message: "Invalid location coordinates",
        });
      }
      normalizedLocation = {
        type: "Point",
        coordinates: location.coordinates.map(Number),
      };
    }

    // Validate & upload media files (up to 20 images @ 5 MB, up to 2 videos @ 50 MB)
    const { imageFiles, videoFiles } = extractUploadedMedia(req.files);

    if (imageFiles.length > MAX_PROPERTY_IMAGES) {
      return res.status(400).json({
        success: false,
        message: `Maximum ${MAX_PROPERTY_IMAGES} images are allowed per property`,
      });
    }
    if (videoFiles.length > MAX_PROPERTY_VIDEOS) {
      return res.status(400).json({
        success: false,
        message: `Maximum ${MAX_PROPERTY_VIDEOS} videos are allowed per property`,
      });
    }

    for (const file of imageFiles) {
      if (file.size > MAX_IMAGE_BYTES) {
        return res.status(400).json({
          success: false,
          message: "Each image must be 5 MB or smaller",
        });
      }
      if (!validateUploadedImageFile(file)) {
        return res.status(400).json({
          success: false,
          message:
            "Uploaded file content is not a valid JPG, PNG, WEBP, or AVIF image",
        });
      }
    }

    for (const file of videoFiles) {
      if (file.size > MAX_VIDEO_BYTES) {
        return res.status(400).json({
          success: false,
          message: "Each video must be 50 MB or smaller",
        });
      }
      if (!validateUploadedVideoFile(file)) {
        return res.status(400).json({
          success: false,
          message: "Uploaded video content is not a valid MP4, WEBM, or MOV file",
        });
      }
    }

    for (const file of imageFiles) {
      const image = await uploadImageAsset(file, "propnexa/properties");
      uploadedImages.push(image);
    }

    for (const file of videoFiles) {
      const video = await uploadVideoAsset(file, "propnexa/properties/videos");
      uploadedVideos.push(video);
    }

    const orderedImages = moveCoverToFront(uploadedImages, coverImageIndex);
    const sanitizedDetails = sanitizeDetailsInput(details);
    const sanitizedPricing = sanitizePricingInput(pricing);

    // Create property in MongoDB (always pending admin approval)
    const propertyPayload = {
      title,
      description,
      propertyType,
      propertySubtype:
        typeof propertySubtype === "string" ? propertySubtype.trim().slice(0, 60) : "",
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
      district: typeof district === "string" ? district.trim().slice(0, 100) : "",
      city,
      state,
      pincode,
      country,
      images: orderedImages,
      videos: uploadedVideos,
      owner: req.user._id,
      status: "pending",
    };

    if (normalizedLocation) {
      propertyPayload.location = normalizedLocation;
    }
    if (sanitizedDetails) {
      propertyPayload.details = sanitizedDetails;
    }
    if (sanitizedPricing) {
      propertyPayload.pricing = sanitizedPricing;
    }

    const property = await Property.create(propertyPayload);

    invalidatePublicPropertyCaches(property._id);

    return res.status(201).json({
      success: true,
      message: "Property created successfully. Waiting for admin approval.",
      property,
    });
  } catch (error) {
    console.error("Create Property Error:", error);

    // Cleanup uploaded media if property creation fails
    if (uploadedImages.length > 0) {
      await Promise.allSettled(
        uploadedImages.map((image) =>
          uploadToCloudinary.destroyMedia(image.publicId, "image")
        )
      );
    }
    if (uploadedVideos.length > 0) {
      await Promise.allSettled(
        uploadedVideos.map((video) =>
          uploadToCloudinary.destroyMedia(video.publicId, "video")
        )
      );
    }

    if (error.name === "ValidationError" || error.name === "CastError") {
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
  } finally {
    await uploadConfig.cleanupTempFiles(req.files);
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
  const newlyUploadedImages = [];
  const newlyUploadedVideos = [];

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
      "propertySubtype",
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
      "district",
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

    if (req.body.details !== undefined) {
      const sanitizedDetails = sanitizeDetailsInput(req.body.details);
      if (sanitizedDetails) {
        property.details = sanitizedDetails;
      }
    }

    if (req.body.pricing !== undefined) {
      const sanitizedPricing = sanitizePricingInput(req.body.pricing);
      if (sanitizedPricing) {
        property.pricing = sanitizedPricing;
      }
    }

    // Handle optional location separately (never invent fake coordinates)
    if (req.body.location !== undefined) {
      if (
        req.body.location === null ||
        (Array.isArray(req.body.location?.coordinates) &&
          req.body.location.coordinates.length === 0)
      ) {
        property.location = undefined;
      } else {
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
    }

    // Handle existing & newly uploaded media
    const { imageFiles, videoFiles } = extractUploadedMedia(req.files);
    const hasMediaUpdate =
      imageFiles.length > 0 ||
      videoFiles.length > 0 ||
      req.body.existingImages !== undefined ||
      req.body.existingVideos !== undefined ||
      req.body.coverImageIndex !== undefined;

    let removedImages = [];
    let removedVideos = [];

    if (hasMediaUpdate) {
      const currentImages = Array.isArray(property.images)
        ? property.images.map((img) => ({ url: img.url, publicId: img.publicId }))
        : [];
      const currentVideos = Array.isArray(property.videos)
        ? property.videos.map((vid) => ({ url: vid.url, publicId: vid.publicId }))
        : [];

      const currentImageMap = new Map(currentImages.map((img) => [img.publicId, img]));
      const currentVideoMap = new Map(currentVideos.map((vid) => [vid.publicId, vid]));

      let keptImages = currentImages;
      if (Array.isArray(req.body.existingImages)) {
        keptImages = req.body.existingImages
          .map((item) => currentImageMap.get(item?.publicId))
          .filter(Boolean);
      }

      let keptVideos = currentVideos;
      if (Array.isArray(req.body.existingVideos)) {
        keptVideos = req.body.existingVideos
          .map((item) => currentVideoMap.get(item?.publicId))
          .filter(Boolean);
      }

      if (keptImages.length + imageFiles.length > MAX_PROPERTY_IMAGES) {
        return res.status(400).json({
          success: false,
          message: `Maximum ${MAX_PROPERTY_IMAGES} images are allowed per property`,
        });
      }
      if (keptVideos.length + videoFiles.length > MAX_PROPERTY_VIDEOS) {
        return res.status(400).json({
          success: false,
          message: `Maximum ${MAX_PROPERTY_VIDEOS} videos are allowed per property`,
        });
      }

      for (const file of imageFiles) {
        if (file.size > MAX_IMAGE_BYTES) {
          return res.status(400).json({
            success: false,
            message: "Each image must be 5 MB or smaller",
          });
        }
        if (!validateUploadedImageFile(file)) {
          return res.status(400).json({
            success: false,
            message:
              "Uploaded file content is not a valid JPG, PNG, WEBP, or AVIF image",
          });
        }
      }

      for (const file of videoFiles) {
        if (file.size > MAX_VIDEO_BYTES) {
          return res.status(400).json({
            success: false,
            message: "Each video must be 50 MB or smaller",
          });
        }
        if (!validateUploadedVideoFile(file)) {
          return res.status(400).json({
            success: false,
            message: "Uploaded video content is not a valid MP4, WEBM, or MOV file",
          });
        }
      }

      for (const file of imageFiles) {
        const uploaded = await uploadImageAsset(file, "propnexa/properties");
        newlyUploadedImages.push(uploaded);
      }

      for (const file of videoFiles) {
        const uploaded = await uploadVideoAsset(
          file,
          "propnexa/properties/videos"
        );
        newlyUploadedVideos.push(uploaded);
      }

      const combinedImages = moveCoverToFront(
        [...keptImages, ...newlyUploadedImages],
        req.body.coverImageIndex
      );
      const combinedVideos = [...keptVideos, ...newlyUploadedVideos];

      const keptImageIds = new Set(keptImages.map((img) => img.publicId));
      const keptVideoIds = new Set(keptVideos.map((vid) => vid.publicId));
      removedImages = currentImages.filter((img) => !keptImageIds.has(img.publicId));
      removedVideos = currentVideos.filter((vid) => !keptVideoIds.has(vid.publicId));

      property.images = combinedImages;
      property.videos = combinedVideos;
    }

    // If an approved property is edited, send it for admin approval again
    if (property.status === "approved") {
      property.status = "pending";
      property.rejectionReason = "";
    }

    // Save with Mongoose schema validation
    await property.save();
    invalidatePublicPropertyCaches(property._id);

    // Clean up removed media after successful DB save
    if (removedImages.length > 0 || removedVideos.length > 0) {
      await Promise.allSettled([
        ...removedImages.map((img) =>
          uploadToCloudinary.destroyMedia(img.publicId, "image")
        ),
        ...removedVideos.map((vid) =>
          uploadToCloudinary.destroyMedia(vid.publicId, "video")
        ),
      ]);
    }

    return res.status(200).json({
      success: true,
      message: "Property updated successfully",
      property,
    });
  } catch (error) {
    console.error("Update Property Error:", error);

    if (newlyUploadedImages.length > 0 || newlyUploadedVideos.length > 0) {
      await Promise.allSettled([
        ...newlyUploadedImages.map((img) =>
          uploadToCloudinary.destroyMedia(img.publicId, "image")
        ),
        ...newlyUploadedVideos.map((vid) =>
          uploadToCloudinary.destroyMedia(vid.publicId, "video")
        ),
      ]);
    }

    if (error.name === "ValidationError" || error.name === "CastError") {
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
  } finally {
    await uploadConfig.cleanupTempFiles(req.files);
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

    // Delete images & videos from Cloudinary
    const imageDeletionResults = await Promise.allSettled([
      ...(property.images || []).map((image) =>
        uploadToCloudinary.destroyMedia(image.publicId, "image")
      ),
      ...(property.videos || []).map((video) =>
        uploadToCloudinary.destroyMedia(video.publicId, "video")
      ),
    ]);

    const failedDeletions = imageDeletionResults.filter(
      (result) =>
        result.status === "rejected" || result.value?.result === "error"
    );

    return res.status(200).json({
      success: true,
      message: "Property deleted successfully",
      imageCleanup:
        failedDeletions.length === 0
          ? "All media deleted successfully"
          : "Property deleted, but some Cloudinary media may need cleanup",
    });
  } catch (error) {
    console.error("Delete Property Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to delete property",
    });
  }
};

// @desc    Get logged-in owner's properties with dynamic progressive filters & facets
// @route   GET /api/properties/owner/my
// @access  Private - Owner only

const getOwnerProperties = async (req, res) => {
  try {
    const ownerId = req.user._id;
    const baseScope = { owner: ownerId, isRemoved: { $ne: true } };

    const categoryParam =
      typeof req.query.category === "string"
        ? req.query.category.trim()
        : typeof req.query.propertySubtype === "string"
          ? req.query.propertySubtype.trim()
          : "";
    const propertyTypeParam =
      typeof req.query.propertyType === "string"
        ? req.query.propertyType.trim().toLowerCase()
        : "";
    const stateParam =
      typeof req.query.state === "string" ? req.query.state.trim() : "";
    const districtParam =
      typeof req.query.district === "string" ? req.query.district.trim() : "";
    const addressParam =
      typeof req.query.address === "string"
        ? req.query.address.trim()
        : typeof req.query.search === "string"
          ? req.query.search.trim()
          : "";
    const statusParam =
      typeof req.query.status === "string"
        ? req.query.status.trim().toLowerCase()
        : "";
    const listingTypeParam =
      typeof req.query.listingType === "string"
        ? req.query.listingType.trim().toLowerCase()
        : "";
    const sortParam =
      typeof req.query.sort === "string"
        ? req.query.sort.trim().toLowerCase()
        : "newest";

    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 12));
    const skip = (page - 1) * limit;

    const filter = { ...baseScope };
    const andClauses = [];

    // Separate Flat vs Apartment cleanly when Owner selects one specifically
    const isSubtypeSpecific =
      categoryParam.toLowerCase() === "flat" ||
      categoryParam.toLowerCase() === "apartment";

    if (categoryParam && categoryParam.toLowerCase() !== "all") {
      const catRegex = new RegExp(`^${escapeRegex(categoryParam)}$`, "i");
      if (isSubtypeSpecific) {
        // Match exact propertySubtype first; for legacy records without propertySubtype,
        // treat "Apartment" as matching propertyType: "apartment" with blank subtype.
        if (categoryParam.toLowerCase() === "apartment") {
          andClauses.push({
            $or: [
              { propertySubtype: catRegex },
              {
                propertyType: "apartment",
                $or: [
                  { propertySubtype: "" },
                  { propertySubtype: { $exists: false } },
                ],
              },
            ],
          });
        } else {
          andClauses.push({ propertySubtype: catRegex });
        }
      } else {
        andClauses.push({
          $or: [{ propertySubtype: catRegex }, { propertyType: catRegex }],
        });
      }
    }

    if (propertyTypeParam && propertyTypeParam !== "all") {
      filter.propertyType = propertyTypeParam;
    }

    if (listingTypeParam && ["sale", "rent"].includes(listingTypeParam)) {
      filter.listingType = listingTypeParam;
    }

    if (stateParam) {
      filter.state = new RegExp(`^${escapeRegex(stateParam)}$`, "i");
    }

    if (districtParam) {
      const distRegex = new RegExp(`^${escapeRegex(districtParam)}$`, "i");
      andClauses.push({
        $or: [{ district: distRegex }, { city: distRegex }],
      });
    }

    if (addressParam) {
      const addrRegex = new RegExp(escapeRegex(addressParam.slice(0, 100)), "i");
      andClauses.push({
        $or: [
          { address: addrRegex },
          { city: addrRegex },
          { district: addrRegex },
          { state: addrRegex },
          { title: addrRegex },
          { pincode: addrRegex },
        ],
      });
    }

    if (andClauses.length > 0) {
      filter.$and = andClauses;
    }

    // Dynamic statistics scope matches ALL active filters EXCEPT `status`
    const statsScope = { ...filter };

    if (statusParam && ["pending", "approved", "rejected", "sold", "rented"].includes(statusParam)) {
      filter.status = statusParam;
    }

    const sortMap = {
      newest: { createdAt: -1 },
      oldest: { createdAt: 1 },
      "price-low": { price: 1 },
      "price-high": { price: -1 },
      "title-asc": { title: 1 },
    };
    const sortSpec = sortMap[sortParam] || sortMap.newest;

    // Fetch owner-scoped dynamic facet pools in parallel
    const categoryScope = { ...baseScope };
    if (categoryParam && categoryParam.toLowerCase() !== "all") {
      const catRegex = new RegExp(`^${escapeRegex(categoryParam)}$`, "i");
      categoryScope.$or = [{ propertySubtype: catRegex }, { propertyType: catRegex }];
    }

    const districtScope = { ...categoryScope };
    if (stateParam) {
      districtScope.state = new RegExp(`^${escapeRegex(stateParam)}$`, "i");
    }

    const [
      properties,
      totalFiltered,
      totalListings,
      overallTotalProperties,
      statusBuckets,
      allOwnerMeta,
      stateDocs,
      districtDocs,
    ] = await Promise.all([
      Property.find(filter).sort(sortSpec).skip(skip).limit(limit).lean(),
      Property.countDocuments(filter),
      Property.countDocuments(statsScope),
      Property.countDocuments(baseScope),
      Property.aggregate([
        { $match: statsScope },
        { $group: { _id: "$status", count: { $sum: 1 } } },
      ]),
      Property.find(baseScope).select("propertySubtype propertyType").lean(),
      Property.distinct("state", categoryScope),
      Property.find(districtScope).select("district city").lean(),
    ]);

    const statusCounts = {
      all: totalListings,
      pending: 0,
      approved: 0,
      rejected: 0,
      sold: 0,
      rented: 0,
    };
    for (const bucket of statusBuckets) {
      if (bucket._id && statusCounts[bucket._id] !== undefined) {
        statusCounts[bucket._id] = bucket.count;
      }
    }

    const categorySet = new Set();
    for (const doc of allOwnerMeta) {
      const label = (doc.propertySubtype || doc.propertyType || "").trim();
      if (label) categorySet.add(label);
    }

    const districtSet = new Set();
    for (const doc of districtDocs) {
      const val = (doc.district || doc.city || "").trim();
      if (val) districtSet.add(val);
    }

    const availableStates = stateDocs
      .filter((s) => typeof s === "string" && s.trim().length > 0)
      .sort((a, b) => a.localeCompare(b));

    const availableDistricts = Array.from(districtSet).sort((a, b) =>
      a.localeCompare(b)
    );

    const availableCategories = Array.from(categorySet).sort((a, b) =>
      a.localeCompare(b)
    );

    return res.status(200).json({
      success: true,
      message: "Owner properties fetched successfully",
      properties,
      totalListings,
      overallTotalProperties,
      statusCounts,
      facets: {
        availableCategories,
        availableStates,
        availableDistricts,
      },
      pagination: {
        currentPage: page,
        totalPages: Math.ceil(totalFiltered / limit),
        totalProperties: totalFiltered,
        limit,
        hasNextPage: page * limit < totalFiltered,
        hasPrevPage: page > 1,
      },
    });
  } catch (error) {
    console.error("Get Owner Properties Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch your properties",
    });
  }
};

// @desc    Get single property owned by logged-in owner (any status, for edit/view)
// @route   GET /api/properties/owner/:id
// @access  Private - Owner only (ownership verified)

const getOwnerSingleProperty = async (req, res) => {
  try {
    return res.status(200).json({
      success: true,
      message: "Owner property details fetched successfully",
      property: req.property,
    });
  } catch (error) {
    console.error("Get Owner Single Property Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch property details",
    });
  }
};

// @desc    Get real Owner-scoped analytics overview & chart series
// @route   GET /api/properties/owner/analytics
// @access  Private - Owner only

const getOwnerAnalytics = async (req, res) => {
  try {
    const ownerId = req.user._id;
    const rangeParam =
      typeof req.query.range === "string"
        ? req.query.range.trim().toLowerCase()
        : "30d";
    const allowedRanges = ["7d", "30d", "90d", "all"];
    const range = allowedRanges.includes(rangeParam) ? rangeParam : "30d";

    const ownerProperties = await Property.find({
      owner: ownerId,
      isRemoved: { $ne: true },
    })
      .select("_id title city state price listingType propertyType propertySubtype status rejectionReason images updatedAt createdAt")
      .sort({ updatedAt: -1 })
      .lean();

    const propertyIds = ownerProperties.map((p) => p._id);

    let approvedCount = 0;
    let pendingCount = 0;
    let rejectedCount = 0;
    let soldOrRentedCount = 0;

    for (const p of ownerProperties) {
      if (p.status === "approved") approvedCount += 1;
      else if (p.status === "pending") pendingCount += 1;
      else if (p.status === "rejected") rejectedCount += 1;
      else if (p.status === "sold" || p.status === "rented") soldOrRentedCount += 1;
    }

    const now = new Date();
    let startDate = null;
    if (range === "7d") {
      startDate = new Date(now);
      startDate.setDate(startDate.getDate() - 6);
      startDate.setHours(0, 0, 0, 0);
    } else if (range === "30d") {
      startDate = new Date(now);
      startDate.setDate(startDate.getDate() - 29);
      startDate.setHours(0, 0, 0, 0);
    } else if (range === "90d") {
      startDate = new Date(now);
      startDate.setDate(startDate.getDate() - 89);
      startDate.setHours(0, 0, 0, 0);
    }

    const dateFormat = range === "all" ? "%Y-%m" : "%Y-%m-%d";

    const inquiryMatch = { owner: ownerId };
    const inquiryRangeMatch = startDate
      ? { owner: ownerId, createdAt: { $gte: startDate } }
      : { owner: ownerId };

    const viewsTotalPipeline =
      propertyIds.length > 0
        ? UserActivity.aggregate([
            { $unwind: "$events" },
            {
              $match: {
                "events.activityType": "property_view",
                "events.property": { $in: propertyIds },
              },
            },
            { $count: "total" },
          ])
        : Promise.resolve([]);

    const viewsSeriesPipeline =
      propertyIds.length > 0
        ? UserActivity.aggregate([
            { $unwind: "$events" },
            {
              $match: {
                "events.activityType": "property_view",
                "events.property": { $in: propertyIds },
                ...(startDate ? { "events.createdAt": { $gte: startDate } } : {}),
              },
            },
            {
              $group: {
                _id: {
                  $dateToString: {
                    format: dateFormat,
                    date: "$events.createdAt",
                  },
                },
                count: { $sum: 1 },
              },
            },
            { $sort: { _id: 1 } },
          ])
        : Promise.resolve([]);

    const [
      totalInquiries,
      viewsTotalAgg,
      viewsSeries,
      inquirySeries,
      recentInquiries,
    ] = await Promise.all([
      Inquiry.countDocuments(inquiryMatch),
      viewsTotalPipeline,
      viewsSeriesPipeline,
      Inquiry.aggregate([
        { $match: inquiryRangeMatch },
        {
          $group: {
            _id: { $dateToString: { format: dateFormat, date: "$createdAt" } },
            count: { $sum: 1 },
          },
        },
        { $sort: { _id: 1 } },
      ]),
      Inquiry.find(inquiryMatch)
        .sort({ createdAt: -1 })
        .limit(5)
        .populate("property", "title city status")
        .populate("buyer", "name")
        .lean(),
    ]);

    const totalViews = viewsTotalAgg[0]?.total || 0;

    // Build continuous bucket map so Recharts renders cleanly
    const viewsMap = new Map(viewsSeries.map((item) => [item._id, item.count]));
    const inquiryMap = new Map(inquirySeries.map((item) => [item._id, item.count]));

    const chartData = [];
    if (range === "all") {
      const keySet = new Set([...viewsMap.keys(), ...inquiryMap.keys()]);
      const keys = Array.from(keySet).sort();
      for (const key of keys) {
        const [y, m] = key.split("-");
        const d = new Date(Number(y), Number(m) - 1, 1);
        chartData.push({
          date: key,
          label: d.toLocaleDateString("en-IN", { month: "short", year: "2-digit" }),
          views: viewsMap.get(key) || 0,
          inquiries: inquiryMap.get(key) || 0,
        });
      }
    } else {
      const days = range === "7d" ? 7 : range === "30d" ? 30 : 90;
      for (let i = days - 1; i >= 0; i -= 1) {
        const d = new Date(now);
        d.setDate(d.getDate() - i);
        const key = d.toISOString().slice(0, 10);
        chartData.push({
          date: key,
          label: d.toLocaleDateString("en-IN", { day: "numeric", month: "short" }),
          views: viewsMap.get(key) || 0,
          inquiries: inquiryMap.get(key) || 0,
        });
      }
    }

    return res.status(200).json({
      success: true,
      message: "Owner analytics fetched successfully",
      range,
      summary: {
        totalListings: ownerProperties.length,
        approvedCount,
        pendingCount,
        rejectedCount,
        soldOrRentedCount,
        totalViews,
        totalInquiries,
      },
      chartData,
      recentProperties: ownerProperties.slice(0, 5),
      recentInquiries,
    });
  } catch (error) {
    console.error("Get Owner Analytics Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch owner analytics",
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

    const filter = { status: "pending", isRemoved: { $ne: true } };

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
  getOwnerProperties,
  getOwnerSingleProperty,
  getOwnerAnalytics,
  updateProperty,
  deleteProperty,
  getPendingProperties,
  approveProperty,
  rejectProperty,
};
