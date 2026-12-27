
const { validationResult } = require("express-validator");
const User = require("../models/User");
const RefreshToken = require("../models/RefreshToken");

const {
  generateAccessToken,
  generateRefreshToken,
  hashRefreshToken,
} = require("../utils/tokenUtils");

const {
  getRefreshCookieOptions,
} = require("../utils/cookieUtils");
const { logAdminAction } = require("../services/auditService");

// ==========================================
// 1. REGISTER USER
// ==========================================

const registerUser = async (req, res) => {
  try {
    const errors = validationResult(req);

    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: errors.array(),
      });
    }

    const { name, email, password, phone, role } = req.body;

    // Check existing email
    const existingUser = await User.findOne({ email });

    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "Email is already registered",
      });
    }

    // Create user (password hashed by User model)
    const user = await User.create({
      name,
      email,
      password,
      phone,
      role,
    });

    return res.status(201).json({
      success: true,
      message: "User registered successfully",
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        isVerified: user.isVerified,
        createdAt: user.createdAt,
      },
    });

  } catch (error) {
    console.error("Registration Error:", error.message);

    if (error.code === 11000) {
      return res.status(409).json({
        success: false,
        message: "Email is already registered",
      });
    }

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};


// ==========================================
// 2. LOGIN USER
// ==========================================

const loginUser = async (req, res) => {
  try {
    const errors = validationResult(req);

    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: errors.array(),
      });
    }

    const { email, password } = req.body;

    // Find user and include password
    const user = await User.findOne({ email }).select("+password");

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    // Check blocked account
    if (user.isBlocked) {
      return res.status(403).json({
        success: false,
        message: "Your account has been blocked",
      });
    }

    // Verify password
    const isPasswordCorrect =
      await user.comparePassword(password);

    if (!isPasswordCorrect) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
      });
    }

    // Generate tokens
    const accessToken = generateAccessToken(user);
    const refreshToken = generateRefreshToken();

    // Calculate refresh token expiry
    const refreshExpiresAt = new Date(
      Date.now() +
        Number(process.env.JWT_REFRESH_EXPIRES_DAYS || 7) *
          24 *
          60 *
          60 *
          1000
    );

    // Store hashed refresh token
    await RefreshToken.create({
      user: user._id,
      tokenHash: hashRefreshToken(refreshToken),
      expiresAt: refreshExpiresAt,
    });

    // Set HttpOnly cookie
    res.cookie(
      "refreshToken",
      refreshToken,
      getRefreshCookieOptions()
    );

    if (user.role === "admin") {
      await logAdminAction({
        adminId: user._id,
        action: "admin_login",
        targetType: "auth",
        targetId: user._id,
        reason: "Admin signed in",
      });
    }

    return res.status(200).json({
      success: true,
      message: "Login successful",
      accessToken,
      user: {
        id: user._id,
        name: user.name,
        email: user.email,
        phone: user.phone || "",
        role: user.role,
        isVerified: user.isVerified,
      },
    });

  } catch (error) {
    console.error("Login Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};


// ==========================================
// 3. REFRESH ACCESS TOKEN
// ==========================================

const refreshAccessToken = async (req, res) => {
  try {
    const refreshToken = req.cookies.refreshToken;

    if (!refreshToken) {
      return res.status(401).json({
        success: false,
        message: "Refresh token missing",
      });
    }

    // Hash received refresh token
    const tokenHash = hashRefreshToken(refreshToken);

    // Find token in database
    const storedToken = await RefreshToken.findOne({
      tokenHash,
    });

    if (!storedToken || storedToken.expiresAt <= new Date()) {
      res.clearCookie(
        "refreshToken",
        getRefreshCookieOptions()
      );

      return res.status(401).json({
        success: false,
        message: "Invalid or expired refresh token",
      });
    }

    // Find associated user
    const user = await User.findById(storedToken.user);

    if (!user || user.isBlocked) {
      await RefreshToken.deleteOne({
        _id: storedToken._id,
      });

      res.clearCookie(
        "refreshToken",
        getRefreshCookieOptions()
      );

      return res.status(403).json({
        success: false,
        message: "Account access denied",
      });
    }

    // Remove old refresh token
    await RefreshToken.deleteOne({
      _id: storedToken._id,
    });

    // Generate new tokens
    const newAccessToken = generateAccessToken(user);
    const newRefreshToken = generateRefreshToken();

    const expiresAt = new Date(
      Date.now() +
        Number(process.env.JWT_REFRESH_EXPIRES_DAYS || 7) *
          24 *
          60 *
          60 *
          1000
    );

    // Store new refresh token hash
    await RefreshToken.create({
      user: user._id,
      tokenHash: hashRefreshToken(newRefreshToken),
      expiresAt,
    });

    // Set new refresh cookie
    res.cookie(
      "refreshToken",
      newRefreshToken,
      getRefreshCookieOptions()
    );

    return res.status(200).json({
      success: true,
      message: "Access token refreshed successfully",
      accessToken: newAccessToken,
    });

  } catch (error) {
    console.error("Refresh Token Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};


// Logout user
const logoutUser = async (req, res) => {
  try {
    const refreshToken = req.cookies?.refreshToken;

    // Clear cookie even if no refresh token exists
    if (!refreshToken) {
      res.clearCookie(
        "refreshToken",
        getRefreshCookieOptions()
      );

      return res.status(200).json({
        success: true,
        message: "Logged out successfully",
      });
    }

    // Hash token and remove its database record
    const tokenHash = hashRefreshToken(refreshToken);

    await RefreshToken.deleteOne({ tokenHash });

    // Clear refresh token cookie
    res.clearCookie(
      "refreshToken",
      getRefreshCookieOptions()
    );

    return res.status(200).json({
      success: true,
      message: "Logged out successfully",
    });
  } catch (error) {
    console.error("Logout Error:", error.message);

    return res.status(500).json({
      success: false,
      message: "Internal server error",
    });
  }
};

// ==========================================
// EXPORT CONTROLLERS
// ==========================================

module.exports = {
  registerUser,
  loginUser,
  refreshAccessToken,
  logoutUser,
};
