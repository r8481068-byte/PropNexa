
const mongoose = require("mongoose");
const Property = require("../models/Property");

// Verify that the logged-in owner owns this property
const verifyPropertyOwnership = async (req, res, next) => {
  try {
    const { id } = req.params;

    // Validate MongoDB ObjectId
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid property ID",
      });
    }

    // Find property
    const property = await Property.findById(id);

    if (!property) {
      return res.status(404).json({
        success: false,
        message: "Property not found",
      });
    }

    // Compare property owner with logged-in user
    if (property.owner.toString() !== req.user._id.toString()) {
      return res.status(403).json({
        success: false,
        message: "You are not authorized to access this property",
      });
    }

    // Attach property to request
    req.property = property;

    next();
  } catch (error) {
    console.error("Property Ownership Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to verify property ownership",
    });
  }
};

module.exports = { verifyPropertyOwnership };
