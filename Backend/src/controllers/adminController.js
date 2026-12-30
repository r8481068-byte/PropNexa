const mongoose = require("mongoose");
const User = require("../models/User");
const Property = require("../models/Property");
const Inquiry = require("../models/Inquiry");
const Favorite = require("../models/Favorite");
const UserActivity = require("../models/UserActivity");
const Report = require("../models/Report");
const AuditLog = require("../models/AuditLog");
const { REPORT_CATEGORIES, REPORT_STATUSES, REPORT_TARGET_TYPES } = require("../models/Report");
const { AUDIT_ACTIONS, AUDIT_TARGET_TYPES } = require("../models/AuditLog");
const { logAdminAction } = require("../services/auditService");
const { createAndEmitNotification } = require("../services/notificationService");
const { invalidatePublicPropertyCaches } = require("../utils/memoryCache");

const ADMIN_INQUIRY_STATUSES = ["new", "contacted", "in_progress", "closed"];
const PROPERTY_STATUSES = ["pending", "approved", "rejected", "sold", "rented"];
const USER_ROLES = ["buyer", "owner", "admin"];

// Maps Admin UI category/subtype labels to legacy Property.propertyType values
// so records created before propertySubtype was populated still match accurately.
const CATEGORY_TO_PROPERTY_TYPE = {
  flat: "apartment",
  apartment: "apartment",
  "independent house": "house",
  house: "house",
  villa: "villa",
  "builder floor": "house",
  "studio apartment": "studio",
  duplex: "house",
  penthouse: "apartment",
  "row house": "house",
  pg: "apartment",
  hotel: "commercial",
  "residential plot": "plot",
  "commercial plot": "plot",
  "agricultural land": "plot",
  "industrial land": "plot",
  "office space": "office",
  shop: "commercial",
  showroom: "commercial",
  "commercial space": "commercial",
  warehouse: "commercial",
};

const escapeRegex = (str) =>
  String(str || "").replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const parsePagination = (query, defaultLimit = 10, maxLimit = 50) => {
  const page = Math.max(1, parseInt(query.page || "1", 10) || 1);
  const rawLimit = parseInt(query.limit || String(defaultLimit), 10);
  const limit = Number.isFinite(rawLimit)
    ? Math.min(maxLimit, Math.max(1, rawLimit))
    : defaultLimit;
  return { page, limit, skip: (page - 1) * limit };
};

const parseDateFilter = ({ range = "all", startDate, endDate } = {}) => {
  if (range === "custom" || (startDate && endDate)) {
    const start = new Date(startDate);
    const end = new Date(endDate);
    if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) {
      return { error: "Invalid custom date range" };
    }
    if (start > end) {
      return { error: "startDate cannot be after endDate" };
    }
    end.setHours(23, 59, 59, 999);
    return {
      range: "custom",
      start,
      end,
      prevStart: new Date(start.getTime() - (end.getTime() - start.getTime())),
      prevEnd: new Date(start.getTime() - 1),
    };
  }

  const daysMap = { "7d": 7, "30d": 30, "90d": 90, all: null };
  if (!Object.prototype.hasOwnProperty.call(daysMap, range)) {
    return { error: "Invalid range. Use 7d, 30d, 90d, all, or custom." };
  }

  const days = daysMap[range];
  if (!days) return { range: "all", start: null, end: null, prevStart: null, prevEnd: null };

  const now = new Date();
  const start = new Date(now.getTime() - days * 24 * 60 * 60 * 1000);
  const prevStart = new Date(start.getTime() - days * 24 * 60 * 60 * 1000);
  return { range, start, end: now, prevStart, prevEnd: new Date(start.getTime() - 1) };
};

const createdRangeQuery = (start, end) => {
  if (!start) return {};
  return { createdAt: { $gte: start, ...(end ? { $lte: end } : {}) } };
};

// ==================================================
// 9.1 DASHBOARD OVERVIEW & RECENT ACTIVITIES
// ==================================================

const getDashboardOverview = async (req, res) => {
  try {
    const df = parseDateFilter(req.query);
    if (df.error) {
      return res.status(400).json({ success: false, message: df.error });
    }

    const periodQ = createdRangeQuery(df.start, df.end);
    const prevQ = createdRangeQuery(df.prevStart, df.prevEnd);
    const propBase = { isRemoved: { $ne: true } };

    const [
      userRolesAgg,
      blockedUsers,
      newUsersPeriod,
      newUsersPrev,
      propStatusAgg,
      removedProps,
      newPropsPeriod,
      inqStatusAgg,
      inqAdminStatusAgg,
      newInqPeriod,
      pendingReports,
      activeUsersPeriod,
    ] = await Promise.all([
      User.aggregate([{ $group: { _id: "$role", count: { $sum: 1 } } }]),
      User.countDocuments({ isBlocked: true }),
      User.countDocuments(periodQ),
      df.prevStart ? User.countDocuments(prevQ) : Promise.resolve(0),
      Property.aggregate([
        { $match: propBase },
        { $group: { _id: "$status", count: { $sum: 1 } } },
      ]),
      Property.countDocuments({ isRemoved: true }),
      Property.countDocuments({ ...propBase, ...periodQ }),
      Inquiry.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }]),
      Inquiry.aggregate([{ $group: { _id: "$adminStatus", count: { $sum: 1 } } }]),
      Inquiry.countDocuments(periodQ),
      Report.countDocuments({ status: { $in: ["pending", "under_review"] } }),
      UserActivity.countDocuments(
        df.start ? { updatedAt: { $gte: df.start, $lte: df.end } } : {}
      ),
    ]);

    const roles = userRolesAgg.reduce((acc, r) => {
      acc[r._id] = r.count;
      return acc;
    }, {});
    const totalUsers = (roles.buyer || 0) + (roles.owner || 0) + (roles.admin || 0);

    const propCounts = propStatusAgg.reduce((acc, p) => {
      acc[p._id] = p.count;
      return acc;
    }, {});
    const totalProperties = Object.values(propCounts).reduce((a, b) => a + b, 0);

    const inqCounts = inqStatusAgg.reduce((acc, i) => {
      acc[i._id] = i.count;
      return acc;
    }, {});
    const inqAdminCounts = inqAdminStatusAgg.reduce((acc, i) => {
      acc[i._id || "new"] = i.count;
      return acc;
    }, {});
    const totalInquiries = Object.values(inqCounts).reduce((a, b) => a + b, 0);

    return res.status(200).json({
      success: true,
      range: df.range,
      stats: {
        users: {
          total: totalUsers,
          buyers: roles.buyer || 0,
          owners: roles.owner || 0,
          admins: roles.admin || 0,
          blocked: blockedUsers,
          newInPeriod: newUsersPeriod,
          previousPeriod: df.prevStart ? newUsersPrev : null,
          activeInPeriod: activeUsersPeriod,
        },
        properties: {
          total: totalProperties,
          approved: propCounts.approved || 0,
          pending: propCounts.pending || 0,
          rejected: propCounts.rejected || 0,
          sold: propCounts.sold || 0,
          rented: propCounts.rented || 0,
          removed: removedProps,
          newInPeriod: newPropsPeriod,
        },
        inquiries: {
          total: totalInquiries,
          pending: inqCounts.pending || 0,
          viewed: inqCounts.viewed || 0,
          replied: inqCounts.replied || 0,
          closed: inqCounts.closed || 0,
          adminNew: inqAdminCounts.new || 0,
          adminInProgress: inqAdminCounts.in_progress || 0,
          newInPeriod: newInqPeriod,
        },
        reports: {
          open: pendingReports,
        },
      },
    });
  } catch (error) {
    console.error("Admin Overview Error:", error.message);
    return res.status(500).json({ success: false, message: "Failed to load dashboard overview" });
  }
};

const getRecentActivities = async (req, res) => {
  try {
    const [recentUsers, recentProperties, recentInquiries, recentAdminActions] =
      await Promise.all([
        User.find({})
          .sort({ createdAt: -1 })
          .limit(5)
          .select("name email role isBlocked createdAt")
          .lean(),
        Property.find({ isRemoved: { $ne: true } })
          .sort({ createdAt: -1 })
          .limit(5)
          .select("title city price listingType status createdAt owner")
          .populate("owner", "name")
          .lean(),
        Inquiry.find({})
          .sort({ createdAt: -1 })
          .limit(5)
          .select("name status adminStatus createdAt property")
          .populate("property", "title city")
          .lean(),
        AuditLog.find({})
          .sort({ createdAt: -1 })
          .limit(6)
          .populate("admin", "name")
          .lean(),
      ]);

    return res.status(200).json({
      success: true,
      recentUsers,
      recentProperties,
      recentInquiries,
      recentAdminActions,
    });
  } catch (error) {
    console.error("Admin Recent Activities Error:", error.message);
    return res.status(500).json({ success: false, message: "Failed to load recent activities" });
  }
};

// ==================================================
// 9.2 ADVANCED USER MANAGEMENT
// ==================================================

const getAdminUsers = async (req, res) => {
  try {
    const { page, limit, skip } = parsePagination(req.query, 10, 50);
    const { search, role, status, sort = "newest" } = req.query;

    const filter = {};
    if (role && USER_ROLES.includes(role)) filter.role = role;
    if (status === "blocked") filter.isBlocked = true;
    if (status === "active") filter.isBlocked = false;

    if (search && typeof search === "string" && search.trim()) {
      const rx = new RegExp(escapeRegex(search.trim().slice(0, 100)), "i");
      filter.$or = [{ name: rx }, { email: rx }];
    }

    const sortMap = {
      newest: { createdAt: -1 },
      oldest: { createdAt: 1 },
      name: { name: 1 },
    };
    const sortObj = sortMap[sort] || sortMap.newest;

    const [users, total] = await Promise.all([
      User.find(filter)
        .select("name email phone role profileImage isVerified isBlocked blockReason blockedAt createdAt updatedAt")
        .sort(sortObj)
        .skip(skip)
        .limit(limit)
        .lean(),
      User.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      users,
      pagination: {
        currentPage: page,
        totalPages: Math.ceil(total / limit),
        totalItems: total,
        limit,
      },
    });
  } catch (error) {
    console.error("Admin List Users Error:", error.message);
    return res.status(500).json({ success: false, message: "Failed to fetch users" });
  }
};

const getAdminUserById = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: "Invalid user ID" });
    }

    const user = await User.findById(id)
      .select("-password -preferences")
      .populate("blockedBy", "name email")
      .lean();

    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    const details = { user };

    if (user.role === "owner") {
      const [ownerProps, statusAgg] = await Promise.all([
        Property.find({ owner: user._id })
          .sort({ createdAt: -1 })
          .limit(10)
          .select("title city price status listingType isRemoved createdAt")
          .lean(),
        Property.aggregate([
          { $match: { owner: user._id, isRemoved: { $ne: true } } },
          { $group: { _id: "$status", count: { $sum: 1 } } },
        ]),
      ]);
      const counts = statusAgg.reduce((a, s) => ({ ...a, [s._id]: s.count }), {});
      details.ownerSummary = {
        totalProperties: Object.values(counts).reduce((x, y) => x + y, 0),
        approved: counts.approved || 0,
        pending: counts.pending || 0,
        rejected: counts.rejected || 0,
        recentProperties: ownerProps,
      };
    }

    if (user.role === "buyer") {
      const [inquiryCount, favoriteCount, activity] = await Promise.all([
        Inquiry.countDocuments({ buyer: user._id }),
        Favorite.countDocuments({ user: user._id }),
        UserActivity.findOne({ user: user._id })
          .select("recentlyViewed searchHistory updatedAt")
          .lean(),
      ]);
      details.buyerSummary = {
        inquiries: inquiryCount,
        favorites: favoriteCount,
        recentlyViewedCount: activity?.recentlyViewed?.length || 0,
        searchHistoryCount: activity?.searchHistory?.length || 0,
        lastActivityAt: activity?.updatedAt || null,
      };
    }

    return res.status(200).json({ success: true, ...details });
  } catch (error) {
    console.error("Admin User Detail Error:", error.message);
    return res.status(500).json({ success: false, message: "Failed to fetch user details" });
  }
};

const blockUser = async (req, res) => {
  try {
    const { id } = req.params;
    const { reason } = req.body || {};

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: "Invalid user ID" });
    }

    if (String(id) === String(req.user._id)) {
      return res.status(400).json({
        success: false,
        message: "Administrators cannot block their own account",
      });
    }

    const trimmedReason = typeof reason === "string" ? reason.trim() : "";
    if (!trimmedReason || trimmedReason.length > 500) {
      return res.status(400).json({
        success: false,
        message: "A valid block reason (1–500 characters) is required",
      });
    }

    const target = await User.findById(id).select("role isBlocked name email");
    if (!target) {
      return res.status(404).json({ success: false, message: "User not found" });
    }
    if (target.role === "admin") {
      return res.status(403).json({
        success: false,
        message: "Cannot block another administrator account",
      });
    }
    if (target.isBlocked) {
      return res.status(409).json({
        success: false,
        message: "User account is already blocked",
      });
    }

    target.isBlocked = true;
    target.blockReason = trimmedReason;
    target.blockedAt = new Date();
    target.blockedBy = req.user._id;
    await target.save();

    await logAdminAction({
      adminId: req.user._id,
      action: "user_blocked",
      targetType: "user",
      targetId: target._id,
      reason: trimmedReason,
      metadata: { targetRole: target.role, targetEmail: target.email },
    });

    return res.status(200).json({
      success: true,
      message: "User account blocked successfully",
      user: {
        _id: target._id,
        name: target.name,
        email: target.email,
        role: target.role,
        isBlocked: target.isBlocked,
        blockReason: target.blockReason,
        blockedAt: target.blockedAt,
      },
    });
  } catch (error) {
    console.error("Block User Error:", error.message);
    return res.status(500).json({ success: false, message: "Failed to block user" });
  }
};

const unblockUser = async (req, res) => {
  try {
    const { id } = req.params;
    const { reason = "Account reviewed and restored" } = req.body || {};

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: "Invalid user ID" });
    }

    const target = await User.findById(id).select("role isBlocked name email");
    if (!target) {
      return res.status(404).json({ success: false, message: "User not found" });
    }
    if (!target.isBlocked) {
      return res.status(409).json({
        success: false,
        message: "User account is not blocked",
      });
    }

    target.isBlocked = false;
    target.blockReason = "";
    target.blockedAt = null;
    target.blockedBy = null;
    await target.save();

    await logAdminAction({
      adminId: req.user._id,
      action: "user_unblocked",
      targetType: "user",
      targetId: target._id,
      reason: String(reason).trim().slice(0, 500),
      metadata: { targetRole: target.role, targetEmail: target.email },
    });

    return res.status(200).json({
      success: true,
      message: "User account unblocked successfully",
      user: {
        _id: target._id,
        name: target.name,
        email: target.email,
        role: target.role,
        isBlocked: target.isBlocked,
      },
    });
  } catch (error) {
    console.error("Unblock User Error:", error.message);
    return res.status(500).json({ success: false, message: "Failed to unblock user" });
  }
};

// ==================================================
// 9.3 ADVANCED PROPERTY MANAGEMENT
// ==================================================

const getAdminProperties = async (req, res) => {
  try {
    const { page, limit, skip } = parsePagination(req.query, 10, 50);
    const {
      search,
      status,
      propertyType,
      propertySubtype,
      state,
      district,
      address,
      pincode,
      listingType,
      includeRemoved,
      includeStats,
      sort = "newest",
    } = req.query;

    const baseFilter = {};
    const andClauses = [];

    if (includeRemoved === "only") {
      baseFilter.isRemoved = true;
    } else if (includeRemoved !== "true") {
      baseFilter.isRemoved = { $ne: true };
    }

    if (propertyType && typeof propertyType === "string" && propertyType.trim()) {
      baseFilter.propertyType = propertyType.trim().toLowerCase();
    }

    if (propertySubtype && typeof propertySubtype === "string" && propertySubtype.trim()) {
      const subtypeClean = propertySubtype.trim().slice(0, 80);
      const subtypeLower = subtypeClean.toLowerCase();
      if (subtypeLower !== "all") {
        const subtypeRx = new RegExp(`^${escapeRegex(subtypeClean)}$`, "i");
        const mappedType = CATEGORY_TO_PROPERTY_TYPE[subtypeLower] || subtypeLower;
        andClauses.push({
          $or: [
            { propertySubtype: subtypeRx },
            {
              propertySubtype: { $in: [null, ""] },
              propertyType: mappedType,
            },
          ],
        });
      }
    }

    if (listingType && ["sale", "rent"].includes(listingType)) {
      baseFilter.listingType = listingType;
    }

    if (state && typeof state === "string" && state.trim()) {
      const stateRx = new RegExp(`^${escapeRegex(state.trim().slice(0, 80))}$`, "i");
      baseFilter.state = stateRx;
    }

    if (district && typeof district === "string" && district.trim()) {
      const distRx = new RegExp(`^${escapeRegex(district.trim().slice(0, 80))}$`, "i");
      andClauses.push({
        $or: [{ district: distRx }, { city: distRx }],
      });
    }

    if (address && typeof address === "string" && address.trim()) {
      const addrRx = new RegExp(escapeRegex(address.trim().slice(0, 100)), "i");
      andClauses.push({
        $or: [
          { address: addrRx },
          { city: addrRx },
          { district: addrRx },
          { state: addrRx },
          { pincode: addrRx },
        ],
      });
    }

    if (pincode && typeof pincode === "string" && pincode.trim()) {
      const pinRx = new RegExp(escapeRegex(pincode.trim().slice(0, 20)), "i");
      baseFilter.pincode = pinRx;
    }

    if (search && typeof search === "string" && search.trim()) {
      const trimmed = search.trim().slice(0, 100);
      const rx = new RegExp(escapeRegex(trimmed), "i");
      const matchingOwners = await User.find({ $or: [{ name: rx }, { email: rx }] })
        .select("_id")
        .lean();
      const orClauses = [
        { title: rx },
        { city: rx },
        { district: rx },
        { state: rx },
        { address: rx },
        { pincode: rx },
      ];
      if (mongoose.isValidObjectId(trimmed)) {
        orClauses.push({ _id: new mongoose.Types.ObjectId(trimmed) });
      }
      if (matchingOwners.length > 0) {
        orClauses.push({ owner: { $in: matchingOwners.map((u) => u._id) } });
      }
      andClauses.push({ $or: orClauses });
    }

    if (andClauses.length > 0) {
      baseFilter.$and = andClauses;
    }

    const filter = { ...baseFilter };
    if (status === "available") {
      filter.status = "approved";
    } else if (status && PROPERTY_STATUSES.includes(status)) {
      filter.status = status;
    }

    const sortMap = {
      newest: { createdAt: -1 },
      oldest: { createdAt: 1 },
      "price-high": { price: -1 },
      "price-low": { price: 1 },
    };

    const wantsStats = includeStats === "true" || includeStats === "1";

    const queryPromises = [
      Property.find(filter)
        .select("title propertyType propertySubtype listingType price area areaUnit bedrooms bathrooms furnishing address district city state pincode status isRemoved removalReason rejectionReason images videos owner createdAt")
        .populate("owner", "name email isBlocked")
        .sort(sortMap[sort] || sortMap.newest)
        .skip(skip)
        .limit(limit)
        .lean(),
      Property.countDocuments(filter),
    ];

    if (wantsStats) {
      queryPromises.push(
        Property.aggregate([
          { $match: baseFilter },
          {
            $facet: {
              total: [{ $count: "count" }],
              approved: [{ $match: { status: "approved" } }, { $count: "count" }],
              pending: [{ $match: { status: "pending" } }, { $count: "count" }],
              rejected: [{ $match: { status: "rejected" } }, { $count: "count" }],
              sold: [{ $match: { status: "sold" } }, { $count: "count" }],
              rented: [{ $match: { status: "rented" } }, { $count: "count" }],
              sale: [{ $match: { listingType: "sale" } }, { $count: "count" }],
              rent: [{ $match: { listingType: "rent" } }, { $count: "count" }],
            },
          },
        ]),
        Property.countDocuments({ isRemoved: { $ne: true } })
      );
    }

    const [properties, total, facetResult, totalActiveProperties] = await Promise.all(
      queryPromises
    );

    const payload = {
      success: true,
      properties,
      pagination: {
        currentPage: page,
        totalPages: Math.ceil(total / limit),
        totalItems: total,
        limit,
      },
    };

    if (wantsStats) {
      const f = facetResult?.[0] || {};
      const readCount = (arr) => arr?.[0]?.count || 0;
      const approved = readCount(f.approved);
      payload.stats = {
        total: readCount(f.total),
        approved,
        pending: readCount(f.pending),
        rejected: readCount(f.rejected),
        sale: readCount(f.sale),
        rent: readCount(f.rent),
        sold: readCount(f.sold),
        rented: readCount(f.rented),
        available: approved,
      };
      payload.totalActiveProperties = totalActiveProperties ?? 0;
    }

    return res.status(200).json(payload);
  } catch (error) {
    console.error("Admin List Properties Error:", error.message);
    return res.status(500).json({ success: false, message: "Failed to fetch properties" });
  }
};

const getAdminPropertyById = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: "Invalid property ID" });
    }

    const property = await Property.findById(id)
      .populate("owner", "name email phone role isBlocked isVerified")
      .populate("removedBy", "name")
      .populate("verificationHistory.admin", "name")
      .lean();

    if (!property) {
      return res.status(404).json({ success: false, message: "Property not found" });
    }

    return res.status(200).json({ success: true, property });
  } catch (error) {
    console.error("Admin Property Detail Error:", error.message);
    return res.status(500).json({ success: false, message: "Failed to fetch property details" });
  }
};

const adminApproveProperty = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: "Invalid property ID" });
    }

    const existing = await Property.findById(id).select("status isRemoved title owner verificationHistory");
    if (!existing) {
      return res.status(404).json({ success: false, message: "Property not found" });
    }
    if (existing.isRemoved) {
      return res.status(409).json({ success: false, message: "Removed properties cannot be approved" });
    }
    if (existing.status === "approved") {
      return res.status(409).json({ success: false, message: "Property is already approved" });
    }

    existing.status = "approved";
    existing.rejectionReason = "";
    existing.verificationHistory.push({
      admin: req.user._id,
      action: "approved",
      reason: "Approved by admin",
      timestamp: new Date(),
    });
    await existing.save();
    invalidatePublicPropertyCaches(existing._id);

    await logAdminAction({
      adminId: req.user._id,
      action: "property_approved",
      targetType: "property",
      targetId: existing._id,
      reason: "Approved by admin",
      metadata: { title: existing.title },
    });

    // Phase 10.1: Notify owner (non-blocking)
    await createAndEmitNotification({
      userId: existing.owner,
      title: "Property Approved",
      message: `Your listing "${existing.title}" has been approved and is now live.`,
      type: "property_approved",
      category: "propertyApproval",
      relatedProperty: existing._id,
    });

    return res.status(200).json({
      success: true,
      message: "Property approved successfully",
      property: existing,
    });
  } catch (error) {
    console.error("Admin Approve Property Error:", error.message);
    return res.status(500).json({ success: false, message: "Failed to approve property" });
  }
};

const adminRejectProperty = async (req, res) => {
  try {
    const { id } = req.params;
    const { rejectionReason } = req.body || {};

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: "Invalid property ID" });
    }

    const trimmedReason = typeof rejectionReason === "string" ? rejectionReason.trim() : "";
    if (!trimmedReason || trimmedReason.length > 500) {
      return res.status(400).json({
        success: false,
        message: "Rejection reason must be between 1 and 500 characters",
      });
    }

    const existing = await Property.findById(id).select("status isRemoved title owner verificationHistory");
    if (!existing) {
      return res.status(404).json({ success: false, message: "Property not found" });
    }
    if (existing.isRemoved) {
      return res.status(409).json({ success: false, message: "Removed properties cannot be rejected" });
    }
    if (existing.status === "rejected") {
      return res.status(409).json({ success: false, message: "Property is already rejected" });
    }

    existing.status = "rejected";
    existing.rejectionReason = trimmedReason;
    existing.verificationHistory.push({
      admin: req.user._id,
      action: "rejected",
      reason: trimmedReason,
      timestamp: new Date(),
    });
    await existing.save();
    invalidatePublicPropertyCaches(existing._id);

    await logAdminAction({
      adminId: req.user._id,
      action: "property_rejected",
      targetType: "property",
      targetId: existing._id,
      reason: trimmedReason,
      metadata: { title: existing.title },
    });

    // Phase 10.1: Notify owner (non-blocking)
    await createAndEmitNotification({
      userId: existing.owner,
      title: "Property Rejected",
      message: `Your listing "${existing.title}" was rejected. Reason: ${trimmedReason}`,
      type: "property_rejected",
      category: "propertyRejection",
      relatedProperty: existing._id,
      metadata: { rejectionReason: trimmedReason },
    });

    return res.status(200).json({
      success: true,
      message: "Property rejected successfully",
      property: existing,
    });
  } catch (error) {
    console.error("Admin Reject Property Error:", error.message);
    return res.status(500).json({ success: false, message: "Failed to reject property" });
  }
};

const adminRemoveProperty = async (req, res) => {
  try {
    const { id } = req.params;
    const { reason } = req.body || {};

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: "Invalid property ID" });
    }

    const trimmedReason = typeof reason === "string" ? reason.trim() : "";
    if (!trimmedReason || trimmedReason.length > 500) {
      return res.status(400).json({
        success: false,
        message: "A removal reason (1–500 characters) is required",
      });
    }

    const existing = await Property.findById(id).select("status isRemoved title owner verificationHistory");
    if (!existing) {
      return res.status(404).json({ success: false, message: "Property not found" });
    }
    if (existing.isRemoved) {
      return res.status(409).json({ success: false, message: "Property is already removed" });
    }

    existing.isRemoved = true;
    existing.removalReason = trimmedReason;
    existing.removedAt = new Date();
    existing.removedBy = req.user._id;
    // Also mark rejected so legacy queries filtering status === "approved" hide it automatically
    existing.status = "rejected";
    existing.rejectionReason = `Removed by admin: ${trimmedReason}`.slice(0, 500);
    existing.verificationHistory.push({
      admin: req.user._id,
      action: "removed",
      reason: trimmedReason,
      timestamp: new Date(),
    });
    await existing.save();
    invalidatePublicPropertyCaches(existing._id);

    await logAdminAction({
      adminId: req.user._id,
      action: "property_removed",
      targetType: "property",
      targetId: existing._id,
      reason: trimmedReason,
      metadata: { title: existing.title },
    });

    // Phase 10.1: Notify owner of admin removal (non-blocking)
    await createAndEmitNotification({
      userId: existing.owner,
      title: "Property Removed by Admin",
      message: `Your listing "${existing.title}" was removed. Reason: ${trimmedReason}`,
      type: "property_removed",
      category: "adminUpdates",
      relatedProperty: existing._id,
      metadata: { removalReason: trimmedReason },
    });

    return res.status(200).json({
      success: true,
      message: "Property removed from public listings",
      property: {
        _id: existing._id,
        title: existing.title,
        isRemoved: existing.isRemoved,
        removalReason: existing.removalReason,
        removedAt: existing.removedAt,
      },
    });
  } catch (error) {
    console.error("Admin Remove Property Error:", error.message);
    return res.status(500).json({ success: false, message: "Failed to remove property" });
  }
};

// ==================================================
// 9.4 INQUIRY & LEAD MANAGEMENT
// ==================================================

const getAdminInquiries = async (req, res) => {
  try {
    const { page, limit, skip } = parsePagination(req.query, 10, 50);
    const { search, status, adminStatus, startDate, endDate } = req.query;

    const filter = {};
    if (status && ["pending", "viewed", "replied", "closed"].includes(status)) {
      filter.status = status;
    }
    if (adminStatus && ADMIN_INQUIRY_STATUSES.includes(adminStatus)) {
      filter.adminStatus = adminStatus;
    }
    if (startDate && endDate) {
      const df = parseDateFilter({ range: "custom", startDate, endDate });
      if (df.error) return res.status(400).json({ success: false, message: df.error });
      filter.createdAt = { $gte: df.start, $lte: df.end };
    }

    if (search && typeof search === "string" && search.trim()) {
      const trimmed = search.trim().slice(0, 100);
      const rx = new RegExp(escapeRegex(trimmed), "i");
      const [matchUsers, matchProps] = await Promise.all([
        User.find({ $or: [{ name: rx }, { email: rx }] }).select("_id").lean(),
        Property.find({ title: rx }).select("_id").lean(),
      ]);
      const orClauses = [{ name: rx }, { email: rx }];
      if (mongoose.isValidObjectId(trimmed)) {
        orClauses.push({ property: new mongoose.Types.ObjectId(trimmed) });
      }
      if (matchUsers.length) {
        const uids = matchUsers.map((u) => u._id);
        orClauses.push({ buyer: { $in: uids } }, { owner: { $in: uids } });
      }
      if (matchProps.length) {
        orClauses.push({ property: { $in: matchProps.map((p) => p._id) } });
      }
      filter.$or = orClauses;
    }

    const [inquiries, total] = await Promise.all([
      Inquiry.find(filter)
        .populate("buyer", "name email")
        .populate("owner", "name email")
        .populate("property", "title city price listingType status")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Inquiry.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      inquiries,
      pagination: {
        currentPage: page,
        totalPages: Math.ceil(total / limit),
        totalItems: total,
        limit,
      },
    });
  } catch (error) {
    console.error("Admin List Inquiries Error:", error.message);
    return res.status(500).json({ success: false, message: "Failed to fetch inquiries" });
  }
};

const getAdminInquiryById = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: "Invalid inquiry ID" });
    }

    const inquiry = await Inquiry.findById(id)
      .populate("buyer", "name email phone role")
      .populate("owner", "name email phone role")
      .populate("property", "title city state price listingType propertyType status")
      .lean();

    if (!inquiry) {
      return res.status(404).json({ success: false, message: "Inquiry not found" });
    }

    return res.status(200).json({ success: true, inquiry });
  } catch (error) {
    console.error("Admin Inquiry Detail Error:", error.message);
    return res.status(500).json({ success: false, message: "Failed to fetch inquiry details" });
  }
};

const updateAdminInquiryStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { adminStatus, adminNotes } = req.body || {};

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: "Invalid inquiry ID" });
    }

    if (!ADMIN_INQUIRY_STATUSES.includes(adminStatus)) {
      return res.status(400).json({
        success: false,
        message: `adminStatus must be one of: ${ADMIN_INQUIRY_STATUSES.join(", ")}`,
      });
    }

    const update = { adminStatus };
    if (typeof adminNotes === "string") {
      update.adminNotes = adminNotes.trim().slice(0, 500);
    }

    // Never overwrites the buyer-owner `status` field
    const updated = await Inquiry.findByIdAndUpdate(
      id,
      { $set: update },
      { returnDocument: "after", runValidators: true }
    )
      .select("_id status adminStatus adminNotes updatedAt")
      .lean();

    if (!updated) {
      return res.status(404).json({ success: false, message: "Inquiry not found" });
    }

    await logAdminAction({
      adminId: req.user._id,
      action: "inquiry_admin_updated",
      targetType: "inquiry",
      targetId: updated._id,
      reason: update.adminNotes || `Admin tracking set to ${adminStatus}`,
      metadata: { adminStatus },
    });

    return res.status(200).json({
      success: true,
      message: "Inquiry tracking status updated",
      inquiry: updated,
    });
  } catch (error) {
    console.error("Admin Update Inquiry Error:", error.message);
    return res.status(500).json({ success: false, message: "Failed to update inquiry tracking" });
  }
};

// ==================================================
// 9.5 REPORTS & CONTENT MODERATION
// ==================================================

const getAdminReports = async (req, res) => {
  try {
    const { page, limit, skip } = parsePagination(req.query, 10, 50);
    const { status, category, targetType } = req.query;

    const filter = {};
    if (status && REPORT_STATUSES.includes(status)) filter.status = status;
    if (category && REPORT_CATEGORIES.includes(category)) filter.category = category;
    if (targetType && REPORT_TARGET_TYPES.includes(targetType)) filter.targetType = targetType;

    const [reports, total] = await Promise.all([
      Report.find(filter)
        .populate("reporter", "name role")
        .populate("reviewedBy", "name")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Report.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      reports,
      pagination: {
        currentPage: page,
        totalPages: Math.ceil(total / limit),
        totalItems: total,
        limit,
      },
    });
  } catch (error) {
    console.error("Admin List Reports Error:", error.message);
    return res.status(500).json({ success: false, message: "Failed to fetch reports" });
  }
};

const getAdminReportById = async (req, res) => {
  try {
    const { id } = req.params;
    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: "Invalid report ID" });
    }

    const report = await Report.findById(id)
      .populate("reporter", "name email role")
      .populate("reviewedBy", "name")
      .lean();

    if (!report) {
      return res.status(404).json({ success: false, message: "Report not found" });
    }

    let target = null;
    if (report.targetType === "property") {
      target = await Property.findById(report.targetId)
        .select("title city price status isRemoved owner")
        .populate("owner", "name")
        .lean();
    } else {
      target = await User.findById(report.targetId)
        .select("name email role isBlocked")
        .lean();
    }

    return res.status(200).json({ success: true, report, target });
  } catch (error) {
    console.error("Admin Report Detail Error:", error.message);
    return res.status(500).json({ success: false, message: "Failed to fetch report details" });
  }
};

const updateReportStatus = async (req, res) => {
  try {
    const { id } = req.params;
    const { status, resolutionReason = "" } = req.body || {};

    if (!mongoose.isValidObjectId(id)) {
      return res.status(400).json({ success: false, message: "Invalid report ID" });
    }

    if (!["under_review", "resolved", "rejected"].includes(status)) {
      return res.status(400).json({
        success: false,
        message: "status must be under_review, resolved, or rejected",
      });
    }

    const trimmedReason = typeof resolutionReason === "string" ? resolutionReason.trim() : "";
    if ((status === "resolved" || status === "rejected") && !trimmedReason) {
      return res.status(400).json({
        success: false,
        message: "A resolution reason is required when resolving or rejecting a report",
      });
    }

    const report = await Report.findById(id);
    if (!report) {
      return res.status(404).json({ success: false, message: "Report not found" });
    }

    if (["resolved", "rejected"].includes(report.status)) {
      return res.status(409).json({
        success: false,
        message: `Report is already ${report.status}`,
      });
    }

    report.status = status;
    report.resolutionReason = trimmedReason.slice(0, 500);
    report.reviewedBy = req.user._id;
    report.reviewedAt = new Date();
    await report.save();

    const actionMap = {
      under_review: "report_under_review",
      resolved: "report_resolved",
      rejected: "report_rejected",
    };

    await logAdminAction({
      adminId: req.user._id,
      action: actionMap[status],
      targetType: "report",
      targetId: report._id,
      reason: report.resolutionReason || `Report marked ${status}`,
      metadata: { reportTargetType: report.targetType, category: report.category },
    });

    return res.status(200).json({
      success: true,
      message: `Report marked as ${status.replace("_", " ")}`,
      report,
    });
  } catch (error) {
    console.error("Update Report Status Error:", error.message);
    return res.status(500).json({ success: false, message: "Failed to update report status" });
  }
};

// ==================================================
// 9.6 PLATFORM ANALYTICS & INSIGHTS (Real MongoDB Aggregations)
// ==================================================

const buildDailyTrend = async (Model, match, field = "createdAt") =>
  Model.aggregate([
    { $match: match },
    {
      $group: {
        _id: {
          $dateToString: { format: "%Y-%m-%d", date: `$${field}` },
        },
        count: { $sum: 1 },
      },
    },
    { $sort: { _id: 1 } },
    { $project: { date: "$_id", count: 1, _id: 0 } },
  ]);

const getUserAnalytics = async (req, res) => {
  try {
    const df = parseDateFilter(req.query);
    if (df.error) return res.status(400).json({ success: false, message: df.error });
    const match = createdRangeQuery(df.start, df.end);

    const [byRole, registrationsTrend] = await Promise.all([
      User.aggregate([{ $match: match }, { $group: { _id: "$role", count: { $sum: 1 } } }]),
      buildDailyTrend(User, match),
    ]);

    return res.status(200).json({
      success: true,
      range: df.range,
      byRole: byRole.map((r) => ({ role: r._id, count: r.count })),
      registrationsTrend,
    });
  } catch (error) {
    console.error("User Analytics Error:", error.message);
    return res.status(500).json({ success: false, message: "Failed to load user analytics" });
  }
};

const getPropertyAnalytics = async (req, res) => {
  try {
    const df = parseDateFilter(req.query);
    if (df.error) return res.status(400).json({ success: false, message: df.error });
    const match = { isRemoved: { $ne: true }, ...createdRangeQuery(df.start, df.end) };

    const [byListingType, byStatus, byCity, byCategory, listingsTrend] = await Promise.all([
      Property.aggregate([{ $match: match }, { $group: { _id: "$listingType", count: { $sum: 1 } } }]),
      Property.aggregate([{ $match: match }, { $group: { _id: "$status", count: { $sum: 1 } } }]),
      Property.aggregate([
        { $match: match },
        { $group: { _id: "$city", count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 10 },
      ]),
      Property.aggregate([
        { $match: match },
        { $group: { _id: "$propertyType", count: { $sum: 1 } } },
        { $sort: { count: -1 } },
      ]),
      buildDailyTrend(Property, match),
    ]);

    return res.status(200).json({
      success: true,
      range: df.range,
      byListingType: byListingType.map((x) => ({ name: x._id, value: x.count })),
      byStatus: byStatus.map((x) => ({ name: x._id, value: x.count })),
      byCity: byCity.map((x) => ({ city: x._id || "Unknown", count: x.count })),
      byCategory: byCategory.map((x) => ({ category: x._id || "Unknown", count: x.count })),
      listingsTrend,
    });
  } catch (error) {
    console.error("Property Analytics Error:", error.message);
    return res.status(500).json({ success: false, message: "Failed to load property analytics" });
  }
};

const getInquiryAnalytics = async (req, res) => {
  try {
    const df = parseDateFilter(req.query);
    if (df.error) return res.status(400).json({ success: false, message: df.error });
    const match = createdRangeQuery(df.start, df.end);

    const [byStatus, inquiriesTrend, topInquired] = await Promise.all([
      Inquiry.aggregate([{ $match: match }, { $group: { _id: "$status", count: { $sum: 1 } } }]),
      buildDailyTrend(Inquiry, match),
      Inquiry.aggregate([
        { $match: match },
        { $group: { _id: "$property", count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: 5 },
        {
          $lookup: {
            from: "properties",
            localField: "_id",
            foreignField: "_id",
            as: "property",
          },
        },
        { $unwind: "$property" },
        {
          $project: {
            propertyId: "$_id",
            title: "$property.title",
            city: "$property.city",
            count: 1,
            _id: 0,
          },
        },
      ]),
    ]);

    return res.status(200).json({
      success: true,
      range: df.range,
      byStatus: byStatus.map((x) => ({ name: x._id, value: x.count })),
      inquiriesTrend,
      topInquired,
    });
  } catch (error) {
    console.error("Inquiry Analytics Error:", error.message);
    return res.status(500).json({ success: false, message: "Failed to load inquiry analytics" });
  }
};

const getPopularAnalytics = async (req, res) => {
  try {
    const limit = Math.min(10, Math.max(1, parseInt(req.query.limit || "5", 10) || 5));

    const [mostFavorited, mostInquired, viewEvents] = await Promise.all([
      Favorite.aggregate([
        { $group: { _id: "$property", count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: limit },
        { $lookup: { from: "properties", localField: "_id", foreignField: "_id", as: "property" } },
        { $unwind: "$property" },
        { $project: { propertyId: "$_id", title: "$property.title", city: "$property.city", count: 1, _id: 0 } },
      ]),
      Inquiry.aggregate([
        { $group: { _id: "$property", count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: limit },
        { $lookup: { from: "properties", localField: "_id", foreignField: "_id", as: "property" } },
        { $unwind: "$property" },
        { $project: { propertyId: "$_id", title: "$property.title", city: "$property.city", count: 1, _id: 0 } },
      ]),
      UserActivity.aggregate([
        { $unwind: "$events" },
        { $match: { "events.activityType": "property_view", "events.property": { $ne: null } } },
        { $group: { _id: "$events.property", count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: limit },
        { $lookup: { from: "properties", localField: "_id", foreignField: "_id", as: "property" } },
        { $unwind: "$property" },
        { $project: { propertyId: "$_id", title: "$property.title", city: "$property.city", count: 1, _id: 0 } },
      ]),
    ]);

    return res.status(200).json({
      success: true,
      mostViewed: viewEvents,
      mostFavorited,
      mostInquired,
    });
  } catch (error) {
    console.error("Popular Analytics Error:", error.message);
    return res.status(500).json({ success: false, message: "Failed to load popular analytics" });
  }
};

// ==================================================
// 9.7 IMMUTABLE ADMIN AUDIT LOGS (READ-ONLY)
// ==================================================

const getAuditLogs = async (req, res) => {
  try {
    const { page, limit, skip } = parsePagination(req.query, 15, 50);
    const { action, targetType, search, startDate, endDate } = req.query;

    const filter = {};
    if (action && AUDIT_ACTIONS.includes(action)) filter.action = action;
    if (targetType && AUDIT_TARGET_TYPES.includes(targetType)) filter.targetType = targetType;

    if (startDate && endDate) {
      const df = parseDateFilter({ range: "custom", startDate, endDate });
      if (df.error) return res.status(400).json({ success: false, message: df.error });
      filter.createdAt = { $gte: df.start, $lte: df.end };
    }

    if (search && typeof search === "string" && search.trim()) {
      const rx = new RegExp(escapeRegex(search.trim().slice(0, 100)), "i");
      const matchingAdmins = await User.find({ name: rx }).select("_id").lean();
      const orClauses = [{ reason: rx }];
      if (matchingAdmins.length) {
        orClauses.push({ admin: { $in: matchingAdmins.map((u) => u._id) } });
      }
      filter.$or = orClauses;
    }

    const [logs, total] = await Promise.all([
      AuditLog.find(filter)
        .populate("admin", "name email")
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      AuditLog.countDocuments(filter),
    ]);

    return res.status(200).json({
      success: true,
      logs,
      pagination: {
        currentPage: page,
        totalPages: Math.ceil(total / limit),
        totalItems: total,
        limit,
      },
    });
  } catch (error) {
    console.error("Admin Audit Logs Error:", error.message);
    return res.status(500).json({ success: false, message: "Failed to fetch audit logs" });
  }
};

module.exports = {
  getDashboardOverview,
  getRecentActivities,
  getAdminUsers,
  getAdminUserById,
  blockUser,
  unblockUser,
  getAdminProperties,
  getAdminPropertyById,
  adminApproveProperty,
  adminRejectProperty,
  adminRemoveProperty,
  getAdminInquiries,
  getAdminInquiryById,
  updateAdminInquiryStatus,
  getAdminReports,
  getAdminReportById,
  updateReportStatus,
  getUserAnalytics,
  getPropertyAnalytics,
  getInquiryAnalytics,
  getPopularAnalytics,
  getAuditLogs,
};
