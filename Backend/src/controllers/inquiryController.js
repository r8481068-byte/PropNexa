const mongoose = require("mongoose");
const { validationResult } = require("express-validator");
const Inquiry = require("../models/Inquiry");
const Property = require("../models/Property");
const { logActivityEvent } = require("../services/activityService");
const { createAndEmitNotification } = require("../services/notificationService");

// @desc    Submit a property inquiry (buyer only)
// @route   POST /api/inquiries
// @access  Private - Buyer only
const createInquiry = async (req, res) => {
  try {
    const errors = validationResult(req);

    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: errors.array()[0]?.msg || "Validation failed",
        errors: errors.array(),
      });
    }

    const { propertyId, name, email, phone, message } = req.body || {};

    if (!mongoose.isValidObjectId(propertyId)) {
      return res.status(400).json({
        success: false,
        message: "Invalid property ID",
      });
    }

    // Derive owner strictly from the database record
    const property = await Property.findOne({
      _id: propertyId,
      status: "approved",
      isRemoved: { $ne: true },
    }).select("_id owner title city propertyType listingType");

    if (!property) {
      return res.status(404).json({
        success: false,
        message: "Approved property not found",
      });
    }

    // Prevent duplicate pending inquiry from same buyer on same property
    const existingPending = await Inquiry.findOne({
      property: property._id,
      buyer: req.user._id,
      status: "pending",
    }).select("_id");

    if (existingPending) {
      return res.status(409).json({
        success: false,
        message: "You already have a pending inquiry for this property",
      });
    }

    const inquiry = await Inquiry.create({
      property: property._id,
      buyer: req.user._id,
      owner: property.owner,
      name,
      email,
      phone,
      message,
      status: "pending",
    });

    // Non-blocking activity log (no inquiry message, email, or phone stored)
    await logActivityEvent(req.user._id, {
      activityType: "inquiry_create",
      property: property._id,
      source: "web",
      metadata: {
        city: property.city,
        propertyType: property.propertyType,
        listingType: property.listingType,
        status: "pending",
      },
    });

    // Phase 10.1: Notify property owner of the new inquiry (non-blocking)
    await createAndEmitNotification({
      userId: property.owner,
      title: "New Property Inquiry",
      message: `${req.user.name || name} sent an inquiry for "${property.title}".`,
      type: "inquiry_new",
      category: "inquiry",
      relatedProperty: property._id,
      relatedInquiry: inquiry._id,
      metadata: { buyerName: req.user.name || name },
    });

    return res.status(201).json({
      success: true,
      message: "Inquiry sent successfully to the property owner",
      inquiry,
    });
  } catch (error) {
    console.error("Create Inquiry Error:", error);

    if (error.name === "ValidationError" || error.name === "CastError") {
      return res.status(400).json({
        success: false,
        message: "Invalid inquiry data",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Failed to send inquiry",
    });
  }
};

// @desc    Get logged-in buyer's sent inquiries
// @route   GET /api/inquiries/my
// @access  Private - Buyer only
const getMyInquiries = async (req, res) => {
  try {
    const inquiries = await Inquiry.find({ buyer: req.user._id })
      .sort({ createdAt: -1 })
      .populate("property", "title city state price listingType propertyType images status")
      .populate("owner", "name profileImage")
      .lean();

    return res.status(200).json({
      success: true,
      message: "Inquiries fetched successfully",
      inquiries,
      totalInquiries: inquiries.length,
    });
  } catch (error) {
    console.error("Get My Inquiries Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch your inquiries",
    });
  }
};

// @desc    Get inquiries received for logged-in owner's properties
// @route   GET /api/inquiries/received
// @access  Private - Owner only
const getReceivedInquiries = async (req, res) => {
  try {
    const inquiries = await Inquiry.find({ owner: req.user._id })
      .sort({ createdAt: -1 })
      .populate("property", "title city state price listingType propertyType images status")
      .populate("buyer", "name profileImage")
      .lean();

    return res.status(200).json({
      success: true,
      message: "Received inquiries fetched successfully",
      inquiries,
      totalInquiries: inquiries.length,
    });
  } catch (error) {
    console.error("Get Received Inquiries Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to fetch received inquiries",
    });
  }
};

// @desc    Update inquiry status (owning property owner only)
// @route   PATCH /api/inquiries/:id/status
// @access  Private - Owner only
const updateInquiryStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status } = req.body || {};
    const allowedStatuses = ["viewed", "replied", "closed"];

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({
        success: false,
        message: "Invalid inquiry ID",
      });
    }

    if (!allowedStatuses.includes(status)) {
      return res.status(400).json({
        success: false,
        message: "Status must be one of: viewed, replied, closed",
      });
    }

    const inquiry = await Inquiry.findOneAndUpdate(
      { _id: id, owner: req.user._id },
      { $set: { status } },
      { returnDocument: "after", runValidators: true }
    );

    if (!inquiry) {
      const exists = await Inquiry.exists({ _id: id });
      if (!exists) {
        return res.status(404).json({
          success: false,
          message: "Inquiry not found",
        });
      }

      return res.status(403).json({
        success: false,
        message: "You are not authorized to update this inquiry",
      });
    }

    // Non-blocking activity log on the buyer's history (status only, no message)
    await logActivityEvent(inquiry.buyer, {
      activityType: "inquiry_status_update",
      property: inquiry.property,
      source: "web",
      metadata: { status },
    });

    // Phase 10.1: Notify buyer when owner responds/updates inquiry status
    await createAndEmitNotification({
      userId: inquiry.buyer,
      title: "Inquiry Status Updated",
      message: `Your inquiry status was updated to "${status}".`,
      type: "inquiry_status",
      category: "inquiry",
      relatedProperty: inquiry.property,
      relatedInquiry: inquiry._id,
      metadata: { status },
    });

    return res.status(200).json({
      success: true,
      message: "Inquiry status updated successfully",
      inquiry,
    });
  } catch (error) {
    console.error("Update Inquiry Status Error:", error);

    return res.status(500).json({
      success: false,
      message: "Failed to update inquiry status",
    });
  }
};

module.exports = {
  createInquiry,
  getMyInquiries,
  getReceivedInquiries,
  updateInquiryStatus,
};
