const User = require("../models/User")
const jwt = require("jsonwebtoken")
const bcrypt = require("bcryptjs")
const crypto = require("crypto")
const { validationResult } = require("express-validator")

// Generate JWT Token
const generateToken = (userId) => {
  return jwt.sign({ id: userId }, process.env.JWT_SECRET || "vird_secret_key_2024", {
    expiresIn: process.env.JWT_EXPIRE || "7d",
  })
}

// @desc    Register user
// @route   POST /api/auth/register
// @access  Public
const register = async (req, res) => {
  try {
    // Check validation errors
    const errors = validationResult(req)
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: errors.array(),
      })
    }

    const { name, email, password, displayName, firstName, lastName, phoneNumber } = req.body

    // Check if user already exists
    const existingUser = await User.findOne({ email: email.toLowerCase() })
    if (existingUser) {
      return res.status(409).json({
        success: false,
        message: "User already exists with this email",
        code: "USER_EXISTS",
      })
    }

    // Create verification token
    const verificationToken = crypto.randomBytes(32).toString("hex")

    // Create new user
    const user = new User({
      name: name || displayName, // ✅ Add this line
      email: email.toLowerCase(),
      password,
      displayName,
      firstName,
      lastName,
      phoneNumber,
      accountStatus: {
        verificationToken,
        verificationExpires: Date.now() + 24 * 60 * 60 * 1000, // 24 hours
      },
    });

    await user.save()

    // Generate tokens
    const accessToken = user.generateAuthToken()
    const refreshToken = user.generateRefreshToken()

    // TODO: Send verification email
    // await sendVerificationEmail(user.email, verificationToken);

    res.status(201).json({
      success: true,
      message: "User registered successfully",
      data: {
       user: user.toJSON(),

        tokens: {
          accessToken,
          refreshToken,
          expiresIn: "7d",
        },
      },
    })
  } catch (error) {
    console.error("Registration error:", error)
    res.status(500).json({
      success: false,
      message: "Registration failed",
      code: "REGISTRATION_ERROR",
    })
  }
}

// @desc    Login user
// @route   POST /api/auth/login
// @access  Public
const login = async (req, res) => {
  try {
    const errors = validationResult(req)
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: errors.array(),
      })
    }

    const { email, password, deviceToken, platform } = req.body

    // Find user with password field
    const user = await User.findByEmail(email)

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
        code: "INVALID_CREDENTIALS",
      })
    }

    // Check if account is locked
    if (user.isLocked) {
      return res.status(423).json({
        success: false,
        message: "Account is temporarily locked due to too many failed login attempts",
        code: "ACCOUNT_LOCKED",
      })
    }

    // Check if account is active
    if (!user.accountStatus.isActive) {
      return res.status(401).json({
        success: false,
        message: "Account is deactivated",
        code: "ACCOUNT_DEACTIVATED",
      })
    }

    // Verify password
    const isPasswordValid = await user.comparePassword(password)

    if (!isPasswordValid) {
      await user.incLoginAttempts()
      return res.status(401).json({
        success: false,
        message: "Invalid email or password",
        code: "INVALID_CREDENTIALS",
      })
    }

    // Reset login attempts on successful login
    await user.resetLoginAttempts()

    // Add device token if provided
    if (deviceToken && platform) {
      await user.addDeviceToken(deviceToken, platform)
    }

    // Generate tokens
    const accessToken = user.generateAuthToken()
    const refreshToken = user.generateRefreshToken()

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
    })
  } catch (error) {
    console.error("Login error:", error)
    res.status(500).json({
      success: false,
      message: "Login failed",
      code: "LOGIN_ERROR",
    })
  }
}

// @desc    Get current user
// @route   GET /api/auth/me
// @access  Private
const getMe = async (req, res) => {
  try {
    const user = await User.findById(req.user.id).select("-password")

    if (!user) {
      return res.status(404).json({
        success: false,
        message: "User not found",
      })
    }

    res.json({
      success: true,
      data: {
        user,
      },
    })
  } catch (error) {
    console.error("Get me error:", error)
    res.status(500).json({
      success: false,
      message: "Server error getting user data",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    })
  }
}

// @desc    Update user profile
// @route   PUT /api/auth/profile
// @access  Private
const updateProfile = async (req, res) => {
  try {
    const errors = validationResult(req)
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: errors.array(),
      })
    }

    const user = req.user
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
    ]

    const updates = {}
    Object.keys(req.body).forEach((key) => {
      if (allowedUpdates.includes(key)) {
        updates[key] = req.body[key]
      }
    })

    Object.assign(user, updates)
    await user.save()

    res.json({
      success: true,
      message: "Profile updated successfully",
      data: {
        user: user.toSafeObject(),
      },
    })
  } catch (error) {
    console.error("Update profile error:", error)
    res.status(500).json({
      success: false,
      message: "Failed to update profile",
      code: "UPDATE_ERROR",
    })
  }
}

// @desc    Change password
// @route   PUT /api/auth/change-password
// @access  Private
const changePassword = async (req, res) => {
  try {
    const errors = validationResult(req)
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        message: "Validation failed",
        errors: errors.array(),
      })
    }

    const { currentPassword, newPassword } = req.body
    const user = await User.findById(req.user._id).select("+password")

    // Verify current password
    const isCurrentPasswordValid = await user.comparePassword(currentPassword)
    if (!isCurrentPasswordValid) {
      return res.status(400).json({
        success: false,
        message: "Current password is incorrect",
        code: "INVALID_CURRENT_PASSWORD",
      })
    }

    // Update password
    user.password = newPassword
    await user.save()

    res.json({
      success: true,
      message: "Password changed successfully",
    })
  } catch (error) {
    console.error("Change password error:", error)
    res.status(500).json({
      success: false,
      message: "Failed to change password",
      code: "PASSWORD_CHANGE_ERROR",
    })
  }
}

// @desc    Verify email
// @route   GET /api/auth/verify-email/:token
// @access  Public
const verifyEmail = async (req, res) => {
  try {
    const { token } = req.params

    const user = await User.findOne({
      "accountStatus.verificationToken": token,
      "accountStatus.verificationExpires": { $gt: Date.now() },
    })

    if (!user) {
      return res.status(400).json({
        success: false,
        message: "Invalid or expired verification token",
        code: "INVALID_VERIFICATION_TOKEN",
      })
    }

    user.accountStatus.isVerified = true
    user.accountStatus.verificationToken = undefined
    user.accountStatus.verificationExpires = undefined
    await user.save()

    res.json({
      success: true,
      message: "Email verified successfully",
    })
  } catch (error) {
    console.error("Email verification error:", error)
    res.status(500).json({
      success: false,
      message: "Email verification failed",
      code: "VERIFICATION_ERROR",
    })
  }
}

// @desc    Resend verification email
// @route   POST /api/auth/resend-verification
// @access  Private
const resendVerification = async (req, res) => {
  try {
    const user = req.user

    if (user.accountStatus.isVerified) {
      return res.status(400).json({
        success: false,
        message: "Email is already verified",
        code: "ALREADY_VERIFIED",
      })
    }

    // Generate new verification token
    const verificationToken = crypto.randomBytes(32).toString("hex")
    user.accountStatus.verificationToken = verificationToken
    user.accountStatus.verificationExpires = Date.now() + 24 * 60 * 60 * 1000 // 24 hours
    await user.save()

    // TODO: Send verification email
    // await sendVerificationEmail(user.email, verificationToken);

    res.json({
      success: true,
      message: "Verification email sent successfully",
    })
  } catch (error) {
    console.error("Resend verification error:", error)
    res.status(500).json({
      success: false,
      message: "Failed to resend verification email",
      code: "RESEND_ERROR",
    })
  }
}

// @desc    Forgot password
// @route   POST /api/auth/forgot-password
// @access  Public
const forgotPassword = async (req, res) => {
  try {
    const { email } = req.body

    const user = await User.findOne({ email: email.toLowerCase() })
    if (!user) {
      // Don't reveal if user exists or not
      return res.json({
        success: true,
        message: "If an account with that email exists, a password reset link has been sent",
      })
    }

    // Generate reset token
    const resetToken = crypto.randomBytes(32).toString("hex")
    user.accountStatus.passwordResetToken = resetToken
    user.accountStatus.passwordResetExpires = Date.now() + 60 * 60 * 1000 // 1 hour
    await user.save()

    // TODO: Send password reset email
    // await sendPasswordResetEmail(user.email, resetToken);

    res.json({
      success: true,
      message: "If an account with that email exists, a password reset link has been sent",
    })
  } catch (error) {
    console.error("Forgot password error:", error)
    res.status(500).json({
      success: false,
      message: "Failed to process password reset request",
      code: "FORGOT_PASSWORD_ERROR",
    })
  }
}

// @desc    Reset password
// @route   POST /api/auth/reset-password/:token
// @access  Public
const resetPassword = async (req, res) => {
  try {
    const { token } = req.params
    const { password } = req.body

    const user = await User.findOne({
      "accountStatus.passwordResetToken": token,
      "accountStatus.passwordResetExpires": { $gt: Date.now() },
    })

    if (!user) {
      return res.status(400).json({
        success: false,
        message: "Invalid or expired reset token",
        code: "INVALID_RESET_TOKEN",
      })
    }

    // Update password
    user.password = password
    user.accountStatus.passwordResetToken = undefined
    user.accountStatus.passwordResetExpires = undefined
    user.accountStatus.loginAttempts = 0
    user.accountStatus.lockUntil = undefined
    await user.save()

    res.json({
      success: true,
      message: "Password reset successfully",
    })
  } catch (error) {
    console.error("Reset password error:", error)
    res.status(500).json({
      success: false,
      message: "Failed to reset password",
      code: "RESET_PASSWORD_ERROR",
    })
  }
}

// @desc    Refresh token
// @route   POST /api/auth/refresh
// @access  Private
const refreshToken = async (req, res) => {
  try {
    const user = req.user // Set by authenticateRefreshToken middleware

    // Generate new access token
    const accessToken = user.generateAuthToken()

    res.json({
      success: true,
      message: "Token refreshed successfully",
      data: {
        accessToken,
        expiresIn: "7d",
      },
    })
  } catch (error) {
    console.error("Token refresh error:", error)
    res.status(500).json({
      success: false,
      message: "Token refresh failed",
      code: "REFRESH_ERROR",
    })
  }
}

// @desc    Logout user (client-side token removal)
// @route   POST /api/auth/logout
// @access  Private
const logout = async (req, res) => {
  try {
    const { deviceToken } = req.body
    const user = req.user

    // Remove device token if provided
    if (deviceToken) {
      await user.removeDeviceToken(deviceToken)
    }

    res.json({
      success: true,
      message: "Logout successful",
    })
  } catch (error) {
    console.error("Logout error:", error)
    res.status(500).json({
      success: false,
      message: "Logout failed",
      code: "LOGOUT_ERROR",
    })
  }
}

// @desc    Delete account
// @route   DELETE /api/auth/account
// @access  Private
const deleteAccount = async (req, res) => {
  try {
    const { password } = req.body
    const user = await User.findById(req.user._id).select("+password")

    // Verify password before deletion
    const isPasswordValid = await user.comparePassword(password)
    if (!isPasswordValid) {
      return res.status(400).json({
        success: false,
        message: "Password is incorrect",
        code: "INVALID_PASSWORD",
      })
    }

    // Soft delete - deactivate account
    user.accountStatus.isActive = false
    user.accountStatus.deactivatedAt = Date.now()
    await user.save()

    res.json({
      success: true,
      message: "Account deleted successfully",
    })
  } catch (error) {
    console.error("Delete account error:", error)
    res.status(500).json({
      success: false,
      message: "Failed to delete account",
      code: "DELETE_ACCOUNT_ERROR",
    })
  }
}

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
