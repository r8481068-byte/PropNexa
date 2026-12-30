const mongoose = require("mongoose");
const Favorite = require("../models/Favorite");
const Property = require("../models/Property");
const { logActivityEvent } = require("../services/activityService");

// @desc    Get logged-in user's favorite properties
// @route   GET /api/favorites
// @access  Private
const getFavorites = async (req, res) => {
  try {
    const favorites = await Favorite.find({ user: req.user._id })
      .sort({ createdAt: -1 })
      .populate({
        path: "property",
        match: { status: "approved", isRemoved: { $ne: true } },
        populate: {
          path: "owner",
          select: "name profileImage",
        },
      })
      .lean();

    // Exclude properties that were deleted or are no longer approved
    const activeFavorites = favorites.filter((fav) => fav.property);
    const properties = activeFavorites.map((fav) => fav.property);
    const favoriteIds = properties.map((prop) => prop._id.toString());

    return res.status(200).json({
      success: true,
      message: "Favorites fetched successfully",
      favorites: properties,
      favoriteIds,
      totalFavorites: properties.length,
    });
  } catch (error) {
    console.error("Get Favorites Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch favorites",
    });
  }
};

// @desc    Add property to logged-in user's favorites
// @route   POST /api/favorites
// @access  Private
const addFavorite = async (req, res) => {
  try {
    const { propertyId } = req.body || {};

    if (!propertyId || !mongoose.isValidObjectId(propertyId)) {
      return res.status(400).json({
        success: false,
        message: "Valid property ID is required",
      });
    }

    const property = await Property.findOne({
      _id: propertyId,
      status: "approved",
      isRemoved: { $ne: true },
    }).select("_id city propertyType listingType");

    if (!property) {
      return res.status(404).json({
        success: false,
        message: "Approved property not found",
      });
    }

    const existing = await Favorite.findOne({
      user: req.user._id,
      property: property._id,
    });

    if (existing) {
      return res.status(409).json({
        success: false,
        message: "Property is already in your favorites",
      });
    }

    const favorite = await Favorite.create({
      user: req.user._id,
      property: property._id,
    });

    if (req.user.role === "buyer") {
      await logActivityEvent(req.user._id, {
        activityType: "favorite_add",
        property: property._id,
        source: "web",
        metadata: {
          city: property.city,
          propertyType: property.propertyType,
          listingType: property.listingType,
        },
      });
    }

    return res.status(201).json({
      success: true,
      message: "Property added to favorites",
      favorite: {
        id: favorite._id,
        propertyId: favorite.property,
        createdAt: favorite.createdAt,
      },
    });
  } catch (error) {
    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Property is already in your favorites",
      });
    }

    console.error("Add Favorite Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to add property to favorites",
    });
  }
};

// @desc    Remove property from logged-in user's favorites
// @route   DELETE /api/favorites/:propertyId
// @access  Private
const removeFavorite = async (req, res) => {
  try {
    const { propertyId } = req.params;

    if (!mongoose.isValidObjectId(propertyId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid property ID",
      });
    }

    const deleted = await Favorite.findOneAndDelete({
      user: req.user._id,
      property: propertyId,
    });

    if (!deleted) {
      return res.status(404).json({
        success: false,
        message: "Property not found in your favorites",
      });
    }

    if (req.user.role === "buyer") {
      await logActivityEvent(req.user._id, {
        activityType: "favorite_remove",
        property: propertyId,
        source: "web",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Property removed from favorites",
      propertyId,
    });
  } catch (error) {
    console.error("Remove Favorite Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to remove property from favorites",
    });
  }
};

module.exports = {
  getFavorites,
  addFavorite,
  removeFavorite,
};
