const jwt = require("jsonwebtoken")
const User = require("../models/User")

// Middleware to verify JWT token
const authenticateToken = async (req, res, next) => {
console.log("🔒 Middleware hit for:", req.method, req.originalUrl, "Token:", req.headers.authorization);

  try {
    const authHeader = req.headers.authorization
    const token = authHeader && authHeader.split(" ")[1] // Bearer TOKEN

    if (!token) {
      return res.status(401).json({
        success: false,
        message: "Access token required",
        code: "TOKEN_REQUIRED",
      })
    }

    // Verify token
    const decoded = jwt.verify(token, process.env.JWT_SECRET, {
      issuer: "vird-app",
      audience: "vird-users",
    })

    // Find user and check if account is active
    const user = await User.findById(decoded.id)

    if (!user) {
      return res.status(401).json({
        success: false,
        message: "User not found",
        code: "USER_NOT_FOUND",
      })
    }

    if (!user.accountStatus.isActive) {
      return res.status(401).json({
        success: false,
        message: "Account is deactivated",
        code: "ACCOUNT_DEACTIVATED",
      })
    }

    if (user.isLocked) {
      return res.status(401).json({
        success: false,
        message: "Account is temporarily locked",
        code: "ACCOUNT_LOCKED",
      })
    }

    // Add user to request object
    req.user = user
    req.userId = user._id

    next()
  } catch (error) {
    console.error("Auth middleware error:", error)

    if (error.name === "JsonWebTokenError") {
      return res.status(401).json({
        success: false,
        message: "Invalid token",
        code: "INVALID_TOKEN",
      })
    }

    if (error.name === "TokenExpiredError") {
      return res.status(401).json({
        success: false,
        message: "Token expired",
        code: "TOKEN_EXPIRED",
      })
    }

    return res.status(500).json({
      success: false,
      message: "Authentication error",
      code: "AUTH_ERROR",
    })
  }
}

// Middleware to verify refresh token
const authenticateRefreshToken = async (req, res, next) => {
  try {
    const { refreshToken } = req.body

    if (!refreshToken) {
      return res.status(401).json({
        success: false,
        message: "Refresh token required",
        code: "REFRESH_TOKEN_REQUIRED",
      })
    }

    const decoded = jwt.verify(refreshToken, process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET, {
      issuer: "vird-app",
      audience: "vird-users",
    })

    if (decoded.type !== "refresh") {
      return res.status(401).json({
        success: false,
        message: "Invalid refresh token",
        code: "INVALID_REFRESH_TOKEN",
      })
    }

    const user = await User.findById(decoded.id)

    if (!user || !user.accountStatus.isActive) {
      return res.status(401).json({
        success: false,
        message: "User not found or inactive",
        code: "USER_INACTIVE",
      })
    }

    req.user = user
    next()
  } catch (error) {
    console.error("Refresh token middleware error:", error)

    if (error.name === "JsonWebTokenError" || error.name === "TokenExpiredError") {
      return res.status(401).json({
        success: false,
        message: "Invalid or expired refresh token",
        code: "INVALID_REFRESH_TOKEN",
      })
    }

    return res.status(500).json({
      success: false,
      message: "Refresh token error",
      code: "REFRESH_ERROR",
    })
  }
}

// Optional authentication - doesn't fail if no token
const optionalAuth = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization
    const token = authHeader && authHeader.split(" ")[1]

    if (!token) {
      return next() // Continue without user
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET, {
      issuer: "vird-app",
      audience: "vird-users",
    })

    const user = await User.findById(decoded.id)

    if (user && user.accountStatus.isActive && !user.isLocked) {
      req.user = user
      req.userId = user._id
    }

    next()
  } catch (error) {
    // Silently continue without user if token is invalid
    next()
  }
}

// Middleware to check if user is verified
const requireVerification = (req, res, next) => {
  if (!req.user.accountStatus.isVerified) {
    return res.status(403).json({
      success: false,
      message: "Email verification required",
      code: "VERIFICATION_REQUIRED",
    })
  }
  next()
}

// Rate limiting middleware for auth endpoints
const authRateLimit = (maxAttempts = 5, windowMs = 15 * 60 * 1000) => {
  const attempts = new Map()

  return (req, res, next) => {
    const key = req.ip + req.path
    const now = Date.now()

    if (!attempts.has(key)) {
      attempts.set(key, { count: 1, resetTime: now + windowMs })
      return next()
    }

    const attempt = attempts.get(key)

    if (now > attempt.resetTime) {
      attempt.count = 1
      attempt.resetTime = now + windowMs
      return next()
    }

    if (attempt.count >= maxAttempts) {
      return res.status(429).json({
        success: false,
        message: "Too many attempts. Please try again later.",
        code: "RATE_LIMIT_EXCEEDED",
        retryAfter: Math.ceil((attempt.resetTime - now) / 1000),
      })
    }

    attempt.count++
    next()
  }
}

module.exports = {
  authenticateToken,
  authenticateRefreshToken,
  optionalAuth,
  requireVerification,
  authRateLimit,
  protect: authenticateToken
}
