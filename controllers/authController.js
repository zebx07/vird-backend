// controllers/authController.js
const User = require("../models/User");
const jwt = require("jsonwebtoken");
const bcrypt = require("bcryptjs");
const crypto = require("crypto");
const { validationResult } = require("express-validator");
const emailService = require("../utils/emailService");
const rateLimit = require("express-rate-limit");

// Enhanced registration with email verification requirement
const register = async (req, res) => {
  console.log("➡️ Received register request:", req.body);

  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: errors.array(),
      });
    }

    const { name, email, password, displayName, firstName, lastName, phoneNumber } = req.body;

    // Check if user already exists
    const existingUser = await User.findOne({ email: email.toLowerCase() });
    if (existingUser) {
      if (!existingUser.accountStatus.isVerified) {
        // User exists but not verified - resend verification
        const verificationToken = crypto.randomBytes(32).toString("hex");
        existingUser.accountStatus.verificationToken = verificationToken;
        existingUser.accountStatus.verificationExpires = Date.now() + 24 * 60 * 60 * 1000;
        await existingUser.save();

        await emailService.sendVerificationEmail(
          existingUser.email,
          verificationToken,
          existingUser.displayName
        );

        return res.status(200).json({
          success: true,
          message: "Account exists but not verified. New verification email sent.",
          requiresVerification: true,
        });
      }

      return res.status(409).json({
        success: false,
        message: "User already exists with this email",
        code: "USER_EXISTS",
      });
    }

    // Create verification token
    const verificationToken = crypto.randomBytes(32).toString("hex");

    // Create new user
    const user = new User({
      name: name || displayName,
      email: email.toLowerCase(),
      password,
      displayName,
      firstName,
      lastName,
      phoneNumber,
      accountStatus: {
        isActive: true,
        isVerified: false, // Require email verification
        verificationToken,
        verificationExpires: Date.now() + 24 * 60 * 60 * 1000, // 24 hours
      },
    });

    await user.save();

    // Send verification email
    const emailSent = await emailService.sendVerificationEmail(
      user.email,
      verificationToken,
      user.displayName
    );

    if (!emailSent) {
      console.error("Failed to send verification email");
      // Don't fail registration if email fails, but log it
    }

    // Don't generate tokens until email is verified
    res.status(201).json({
      success: true,
      message: "Registration successful! Please check your email to verify your account.",
      data: {
        user: {
          id: user._id,
          email: user.email,
          displayName: user.displayName,
          isVerified: user.accountStatus.isVerified,
        },
        requiresVerification: true,
      },
    });
  } catch (error) {
    console.error("❌ Registration error:", error);
    res.status(500).json({
      success: false,
      message: "Registration failed",
      code: "REGISTRATION_ERROR",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};

// Enhanced login with security checks
const login = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: errors.array(),
      });
    }

    const { email, password, deviceToken, platform } = req.body;
    const clientIP = req.ip || req.connection.remoteAddress;
    const userAgent = req.get('User-Agent');

    // Find user with password field
    const user = await User.findByEmail(email);

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
        code: "INVALID_CREDENTIALS",
      });
    }

    // Check if account is locked
    if (user.isLocked) {
      const lockTimeRemaining = Math.ceil((user.accountStatus.lockUntil - Date.now()) / (1000 * 60));
      return res.status(423).json({
        success: false,
        message: `Account is temporarily locked. Try again in ${lockTimeRemaining} minutes.`,
        code: "ACCOUNT_LOCKED",
        lockTimeRemaining,
      });
    }

    // Check if account is active
    if (!user.accountStatus.isActive) {
      return res.status(401).json({
        success: false,
        message: "Account is deactivated",
        code: "ACCOUNT_DEACTIVATED",
      });
    }

    // Verify password
    const isPasswordValid = await user.comparePassword(password);

    if (!isPasswordValid) {
      await user.incLoginAttempts();
      
      // Send security alert after multiple failed attempts
      if (user.accountStatus.loginAttempts >= 3) {
        await emailService.sendSecurityAlert(
          user.email,
          user.displayName,
          'multiple_failed_logins',
          `${user.accountStatus.loginAttempts} failed login attempts from IP: ${clientIP}`
        );
      }

      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
        code: "INVALID_CREDENTIALS",
      });
    }

    // Check if email is verified
    if (!user.accountStatus.isVerified) {
      return res.status(403).json({
        success: false,
        message: "Please verify your email address before logging in",
        code: "EMAIL_NOT_VERIFIED",
        canResendVerification: true,
      });
    }

    // Reset login attempts on successful login
    await user.resetLoginAttempts();

    // Check for new device login
    const isNewDevice = !user.deviceTokens.some(dt => dt.token === deviceToken);
    if (isNewDevice && deviceToken) {
      await emailService.sendSecurityAlert(
        user.email,
        user.displayName,
        'login_from_new_device',
        `New ${platform || 'unknown'} device login from IP: ${clientIP}`
      );
    }

    // Add device token if provided
    if (deviceToken && platform) {
      await user.addDeviceToken(deviceToken, platform);
    }

    // Update login stats
    user.accountStatus.lastLogin = new Date();
    user.stats.loginCount += 1;
    user.stats.lastActive = new Date();
    await user.save();

    // Generate tokens
    const accessToken = user.generateAuthToken();
    const refreshToken = user.generateRefreshToken();

    res.json({
      success: true,
      message: "Login successful",
      data: {
        user: user.toJSON(),
        tokens: {
          accessToken,
          refreshToken,
          expiresIn: "7d",
        },
      },
    });
  } catch (error) {
    console.error("Login error:", error);
    res.status(500).json({
      success: false,
      message: "Login failed",
      code: "LOGIN_ERROR",
    });
  }
};

// Enhanced email verification
const verifyEmail = async (req, res) => {
  try {
    const { token } = req.params;

    const user = await User.findOne({
      "accountStatus.verificationToken": token,
      "accountStatus.verificationExpires": { $gt: Date.now() },
    });

    if (!user) {
      return res.status(400).json({
        success: false,
        message: "Invalid or expired verification token",
        code: "INVALID_VERIFICATION_TOKEN",
      });
    }

    // Verify the user
    user.accountStatus.isVerified = true;
    user.accountStatus.verificationToken = undefined;
    user.accountStatus.verificationExpires = undefined;
    user.accountStatus.lastLogin = new Date();
    await user.save();

    // Send welcome email
    await emailService.sendWelcomeEmail(user.email, user.displayName);

    // Generate tokens for immediate login
    const accessToken = user.generateAuthToken();
    const refreshToken = user.generateRefreshToken();

    res.json({
      success: true,
      message: "Email verified successfully! Welcome to Vird!",
      data: {
        user: user.toJSON(),
        tokens: {
          accessToken,
          refreshToken,
          expiresIn: "7d",
        },
      },
    });
  } catch (error) {
    console.error("Email verification error:", error);
    res.status(500).json({
      success: false,
      message: "Email verification failed",
      code: "VERIFICATION_ERROR",
    });
  }
};

// Enhanced resend verification
const resendVerification = async (req, res) => {
  try {
    const { email } = req.body;
    
    // Allow resending by email if user is not authenticated
    let user;
    if (req.user) {
      user = req.user;
    } else if (email) {
      user = await User.findOne({ email: email.toLowerCase() });
    }

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
        code: "USER_NOT_FOUND",
      });
    }

    if (user.accountStatus.isVerified) {
      return res.status(400).json({
        success: false,
        message: "Email is already verified",
        code: "ALREADY_VERIFIED",
      });
    }

    // Generate new verification token
    const verificationToken = crypto.randomBytes(32).toString("hex");
    user.accountStatus.verificationToken = verificationToken;
    user.accountStatus.verificationExpires = Date.now() + 24 * 60 * 60 * 1000; // 24 hours
    await user.save();

    // Send verification email
    const emailSent = await emailService.sendVerificationEmail(
      user.email,
      verificationToken,
      user.displayName
    );

    if (!emailSent) {
      return res.status(500).json({
        success: false,
        message: "Failed to send verification email",
        code: "EMAIL_SEND_FAILED",
      });
    }

    res.json({
      success: true,
      message: "Verification email sent successfully",
    });
  } catch (error) {
    console.error("Resend verification error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to resend verification email",
      code: "RESEND_ERROR",
    });
  }
};

// Enhanced forgot password
const forgotPassword = async (req, res) => {
  try {
    const { email } = req.body;

    const user = await User.findOne({ email: email.toLowerCase() });
    
    // Always return success to prevent email enumeration
    const successResponse = {
      success: true,
      message: "If an account with that email exists, a password reset link has been sent",
    };

    if (!user) {
      return res.json(successResponse);
    }

    // Generate reset token
    const resetToken = crypto.randomBytes(32).toString("hex");
    user.accountStatus.passwordResetToken = resetToken;
    user.accountStatus.passwordResetExpires = Date.now() + 60 * 60 * 1000; // 1 hour
    await user.save();

    // Send password reset email
    const emailSent = await emailService.sendPasswordResetEmail(
      user.email,
      resetToken,
      user.displayName
    );

    if (!emailSent) {
      console.error("Failed to send password reset email");
    }

    res.json(successResponse);
  } catch (error) {
    console.error("Forgot password error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to process password reset request",
      code: "FORGOT_PASSWORD_ERROR",
    });
  }
};

// Enhanced password reset
const resetPassword = async (req, res) => {
  try {
    const { token } = req.params;
    const { password } = req.body;

    const user = await User.findOne({
      "accountStatus.passwordResetToken": token,
      "accountStatus.passwordResetExpires": { $gt: Date.now() },
    });

    if (!user) {
      return res.status(400).json({
        success: false,
        message: "Invalid or expired reset token",
        code: "INVALID_RESET_TOKEN",
      });
    }

    // Update password
    user.password = password;
    user.accountStatus.passwordResetToken = undefined;
    user.accountStatus.passwordResetExpires = undefined;
    user.accountStatus.loginAttempts = 0;
    user.accountStatus.lockUntil = undefined;
    await user.save();

    // Send security alert
    await emailService.sendSecurityAlert(
      user.email,
      user.displayName,
      'password_changed',
      'Your password was successfully changed via password reset'
    );

    res.json({
      success: true,
      message: "Password reset successfully",
    });
  } catch (error) {
    console.error("Reset password error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to reset password",
      code: "RESET_PASSWORD_ERROR",
    });
  }
};

// Rest of your existing functions...
const getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select("-password");

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      });
    }

    res.json({
      success: true,
      data: {
        user,
      },
    });
  } catch (error) {
    console.error("Get me error:", error);
    res.status(500).json({
      success: false,
      message: "Server error getting user data",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    });
  }
};

const updateProfile = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: errors.array(),
      });
    }

    const user = req.user;
    const allowedUpdates = [
      "displayName",
      "firstName",
      "lastName",
      "phoneNumber",
      "dateOfBirth",
      "gender",
      "location",
      "preferences",
      "spiritualProfile",
    ];

    const updates = {};
    Object.keys(req.body).forEach((key) => {
      if (allowedUpdates.includes(key)) {
        updates[key] = req.body[key];
      }
    });

    Object.assign(user, updates);
    await user.save();

    res.json({
      success: true,
      message: "Profile updated successfully",
      data: {
        user: user.toJSON(),
      },
    });
  } catch (error) {
    console.error("Update profile error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to update profile",
      code: "UPDATE_ERROR",
    });
  }
};

const changePassword = async (req, res) => {
  try {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: errors.array(),
      });
    }

    const { currentPassword, newPassword } = req.body;
    const user = await User.findById(req.user._id).select("+password");

    // Verify current password
    const isCurrentPasswordValid = await user.comparePassword(currentPassword);
    if (!isCurrentPasswordValid) {
      return res.status(400).json({
        success: false,
        message: "Current password is incorrect",
        code: "INVALID_CURRENT_PASSWORD",
      });
    }

    // Update password
    user.password = newPassword;
    await user.save();

    // Send security alert
    await emailService.sendSecurityAlert(
      user.email,
      user.displayName,
      'password_changed',
      'Your password was successfully changed from your account settings'
    );

    res.json({
      success: true,
      message: "Password changed successfully",
    });
  } catch (error) {
    console.error("Change password error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to change password",
      code: "PASSWORD_CHANGE_ERROR",
    });
  }
};

const refreshToken = async (req, res) => {
  try {
    const user = req.user; // Set by authenticateRefreshToken middleware

    // Generate new access token
    const accessToken = user.generateAuthToken();

    res.json({
      success: true,
      message: "Token refreshed successfully",
      data: {
        accessToken,
        expiresIn: "7d",
      },
    });
  } catch (error) {
    console.error("Token refresh error:", error);
    res.status(500).json({
      success: false,
      message: "Token refresh failed",
      code: "REFRESH_ERROR",
    });
  }
};

const logout = async (req, res) => {
  try {
    const { deviceToken } = req.body;
    const user = req.user;

    // Remove device token if provided
    if (deviceToken) {
      await user.removeDeviceToken(deviceToken);
    }

    res.json({
      success: true,
      message: "Logout successful",
    });
  } catch (error) {
    console.error("Logout error:", error);
    res.status(500).json({
      success: false,
      message: "Logout failed",
      code: "LOGOUT_ERROR",
    });
  }
};

const deleteAccount = async (req, res) => {
  try {
    const { password } = req.body;
    const user = await User.findById(req.user._id).select("+password");

    // Verify password before deletion
    const isPasswordValid = await user.comparePassword(password);
    if (!isPasswordValid) {
      return res.status(400).json({
        success: false,
        message: "Password is incorrect",
        code: "INVALID_PASSWORD",
      });
    }

    // Soft delete - deactivate account
    user.accountStatus.isActive = false;
    user.accountStatus.deactivatedAt = Date.now();
    await user.save();

    res.json({
      success: true,
      message: "Account deleted successfully",
    });
  } catch (error) {
    console.error("Delete account error:", error);
    res.status(500).json({
      success: false,
      message: "Failed to delete account",
      code: "DELETE_ACCOUNT_ERROR",
    });
  }
};

module.exports = {
  register,
  login,
  getMe,
  updateProfile,
  changePassword,
  verifyEmail,
  resendVerification,
  forgotPassword,
  resetPassword,
  refreshToken,
  logout,
  deleteAccount,
}
