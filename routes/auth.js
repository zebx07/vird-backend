const express = require("express")
const { body, param } = require("express-validator")
const {
  register,
  login,
  refreshToken,
  logout,
  getMe, // ✅ Renamed from getProfile
  updateProfile,
  changePassword,
  verifyEmail,
  resendVerification,
  forgotPassword,
  resetPassword,
  deleteAccount,
} = require("../controllers/authController")
const { authenticateToken, authenticateRefreshToken, authRateLimit } = require("../middleware/auth")

const router = express.Router()

// Validation rules
const registerValidation = [
  body("email").isEmail().normalizeEmail().withMessage("Please provide a valid email"),
  body("password")
    .isLength({ min: 6 })
    .withMessage("Password must be at least 6 characters long")
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
    .withMessage("Password must contain at least one uppercase letter, one lowercase letter, and one number"),
  body("displayName")
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage("Display name must be between 2 and 50 characters"),
  body("firstName").optional().trim().isLength({ max: 30 }).withMessage("First name cannot exceed 30 characters"),
  body("lastName").optional().trim().isLength({ max: 30 }).withMessage("Last name cannot exceed 30 characters"),
  body("phoneNumber")
    .optional()
    .matches(/^\+?[\d\s-()]+$/)
    .withMessage("Please provide a valid phone number"),
]

const loginValidation = [
  body("email").isEmail().normalizeEmail().withMessage("Please provide a valid email"),
  body("password").notEmpty().withMessage("Password is required"),
  body("deviceToken").optional().isString().withMessage("Device token must be a string"),
  body("platform").optional().isIn(["ios", "android", "web"]).withMessage("Platform must be ios, android, or web"),
]

const updateProfileValidation = [
  body("displayName")
    .optional()
    .trim()
    .isLength({ min: 2, max: 50 })
    .withMessage("Display name must be between 2 and 50 characters"),
  body("firstName").optional().trim().isLength({ max: 30 }).withMessage("First name cannot exceed 30 characters"),
  body("lastName").optional().trim().isLength({ max: 30 }).withMessage("Last name cannot exceed 30 characters"),
  body("phoneNumber")
    .optional()
    .matches(/^\+?[\d\s-()]+$/)
    .withMessage("Please provide a valid phone number"),
  body("dateOfBirth").optional().isISO8601().withMessage("Please provide a valid date"),
  body("gender").optional().isIn(["male", "female", "other", "prefer_not_to_say"]).withMessage("Invalid gender option"),
]

const changePasswordValidation = [
  body("currentPassword").notEmpty().withMessage("Current password is required"),
  body("newPassword")
    .isLength({ min: 6 })
    .withMessage("New password must be at least 6 characters long")
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
    .withMessage("New password must contain at least one uppercase letter, one lowercase letter, and one number"),
]

const forgotPasswordValidation = [body("email").isEmail().normalizeEmail().withMessage("Please provide a valid email")]

const resetPasswordValidation = [
  param("token").isLength({ min: 64, max: 64 }).withMessage("Invalid reset token"),
  body("password")
    .isLength({ min: 6 })
    .withMessage("Password must be at least 6 characters long")
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/)
    .withMessage("Password must contain at least one uppercase letter, one lowercase letter, and one number"),
]

const deleteAccountValidation = [body("password").notEmpty().withMessage("Password is required for account deletion")]

// Public routes
router.post("/register", authRateLimit(3, 15 * 60 * 1000), registerValidation, register)
router.post("/login", authRateLimit(5, 15 * 60 * 1000), loginValidation, login)
router.post("/refresh-token", authenticateRefreshToken, refreshToken)
router.post("/forgot-password", authRateLimit(3, 60 * 60 * 1000), forgotPasswordValidation, forgotPassword)
router.post("/reset-password/:token", authRateLimit(3, 15 * 60 * 1000), resetPasswordValidation, resetPassword)
router.get("/verify-email/:token", verifyEmail)

// Protected routes
router.use(authenticateToken) // All routes below require authentication

router.post("/logout", logout)
router.get("/profile", getMe) // ✅ FIXED
router.put("/profile", updateProfileValidation, updateProfile)
router.post("/change-password", changePasswordValidation, changePassword)
router.post("/resend-verification", resendVerification)
router.delete("/delete-account", deleteAccountValidation, deleteAccount)

// Health check for auth service
router.get("/health", (req, res) => {
  res.json({
    success: true,
    message: "Auth service is healthy",
    timestamp: new Date().toISOString(),
    user: req.user ? req.user._id : null,
  })
})

module.exports = router
