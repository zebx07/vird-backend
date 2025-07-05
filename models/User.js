const mongoose = require("mongoose")
const bcrypt = require("bcryptjs")
const jwt = require("jsonwebtoken")

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Name is required"],
      trim: true,
      maxlength: [50, "Name cannot exceed 50 characters"],
      minlength: [2, "Name must be at least 2 characters"],
    },
    email: {
      type: String,
      required: [true, "Email is required"],
      unique: true,
      lowercase: true,
      trim: true,
      match: [/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/, "Please enter a valid email"],
      index: true,
    },
    password: {
      type: String,
      required: [true, "Password is required"],
      minlength: [6, "Password must be at least 6 characters"],
      select: false, // Don't include password in queries by default
    },
    displayName: {
      type: String,
      required: [true, "Display name is required"],
      trim: true,
      maxlength: [50, "Display name cannot exceed 50 characters"],
    },
    firstName: {
      type: String,
      trim: true,
      maxlength: [30, "First name cannot exceed 30 characters"],
    },
    lastName: {
      type: String,
      trim: true,
      maxlength: [30, "Last name cannot exceed 30 characters"],
    },
    phoneNumber: {
      type: String,
      trim: true,
      match: [/^\+?[\d\s-()]+$/, "Please enter a valid phone number"],
    },
    dateOfBirth: {
      type: Date,
    },
    gender: {
      type: String,
      enum: ["male", "female", "prefer_not_to_say"],
      default: "prefer_not_to_say",
    },
    bio: {
      type: String,
      maxlength: [500, "Bio cannot exceed 500 characters"],
      trim: true,
    },
    avatar: {
      type: String,
      default: null,
    },
    location: {
      country: String,
      city: String,
      timezone: String,
    },
    preferences: {
      language: {
        type: String,
        default: "en",
        enum: ["en", "ar", "ur", "tr", "fr", "id"],
      },
      notifications: {
        prayerReminders: { type: Boolean, default: true },
        dhikrReminders: { type: Boolean, default: true },
        communityUpdates: { type: Boolean, default: true },
        wisdomQuotes: { type: Boolean, default: true },
      },
      privacy: {
        profileVisibility: {
          type: String,
          enum: ["public", "friends", "private"],
          default: "friends",
        },
        showOnlineStatus: { type: Boolean, default: true },
      },
      theme: {
        type: String,
        enum: ["light", "dark", "auto"],
        default: "auto",
      },
    },
    spiritualProfile: {
      favoriteReciter: String,
      currentJuz: { type: Number, default: 1, min: 1, max: 30 },
      completedJuz: [{ type: Number, min: 1, max: 30 }],
      dhikrCount: { type: Number, default: 0 },
      prayerStreak: { type: Number, default: 0 },
      lastPrayerTime: Date,
      favoriteSupplications: [String],
    },
    accountStatus: {
      isActive: { type: Boolean, default: true },
      isVerified: { type: Boolean, default: false },
      verificationToken: String,
      verificationExpires: Date,
      lastLogin: Date,
      loginAttempts: { type: Number, default: 0 },
      lockUntil: Date,
    },
    deviceTokens: [
      {
        token: String,
        platform: {
          type: String,
          enum: ["ios", "android", "web"],
        },
        createdAt: {
          type: Date,
          default: Date.now,
        },
      },
    ],
    socialConnections: {
      friends: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
      following: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
      followers: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
      blockedUsers: [{ type: mongoose.Schema.Types.ObjectId, ref: "User" }],
    },
    stats: {
      totalChats: {
        type: Number,
        default: 0,
        min: 0,
      },
      totalMessages: {
        type: Number,
        default: 0,
        min: 0,
      },
      totalPosts: {
        type: Number,
        default: 0,
        min: 0,
      },
      totalPrayers: {
        type: Number,
        default: 0,
        min: 0,
      },
      totalDhikr: {
        type: Number,
        default: 0,
        min: 0,
      },
      lastActive: {
        type: Date,
        default: Date.now,
      },
      joinedDate: {
        type: Date,
        default: Date.now,
      },
      loginCount: {
        type: Number,
        default: 0,
        min: 0,
      },
      totalChatMessages: { type: Number, default: 0 },
      joinedCommunities: { type: Number, default: 0 },
      wisdomRead: { type: Number, default: 0 },
    },
    role: {
      type: String,
      enum: ["user", "moderator", "admin"],
      default: "user",
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      transform: (doc, ret) => {
        delete ret.password
        delete ret.accountStatus.verificationToken
        delete ret.accountStatus.loginAttempts
        delete ret.accountStatus.lockUntil
        delete ret.deviceTokens
        return ret
      },
    },
    toObject: {
      virtuals: true,
      transform: (doc, ret) => {
        delete ret.password
        delete ret.accountStatus.verificationToken
        delete ret.accountStatus.loginAttempts
        delete ret.accountStatus.lockUntil
        delete ret.deviceTokens
        return ret
      },
    },
  },
)

// Indexes for better performance
userSchema.index({ email: 1 })
userSchema.index({ displayName: 1 })
userSchema.index({ "accountStatus.isActive": 1 })
userSchema.index({ "stats.lastActive": -1 })
userSchema.index({ createdAt: -1 })

// Virtual for user's initials
userSchema.virtual("initials").get(function () {
  if (this.firstName && this.lastName) {
    return (this.firstName.charAt(0) + this.lastName.charAt(0)).toUpperCase()
  }
  return this.displayName.charAt(0).toUpperCase()
})

// Virtual for full name
userSchema.virtual("fullName").get(function () {
  if (this.firstName && this.lastName) {
    return `${this.firstName} ${this.lastName}`
  }
  return this.displayName
})

// Virtual for account lock status
userSchema.virtual("isLocked").get(function () {
  return !!(this.accountStatus.lockUntil && this.accountStatus.lockUntil > Date.now())
})

// Virtual for user's age (if birthdate is added later)
userSchema.virtual("isOnline").get(function () {
  const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000)
  return this.stats.lastActive > fiveMinutesAgo
})

// Pre-save middleware to hash password
userSchema.pre("save", async function (next) {
  // Only hash the password if it has been modified (or is new)
  if (!this.isModified("password")) return next()

  try {
    // Hash password with cost of 12
    const salt = await bcrypt.genSalt(12)
    this.password = await bcrypt.hash(this.password, salt)
    next()
  } catch (error) {
    next(error)
  }
})

// Pre-save middleware to update displayName if firstName/lastName changed
userSchema.pre("save", function (next) {
  if (this.firstName && this.lastName && !this.displayName) {
    this.displayName = `${this.firstName} ${this.lastName}`
  }
  next()
})

// Update login stats before saving
userSchema.pre("save", function (next) {
  if (this.isModified("stats.lastLogin")) {
    this.stats.loginCount += 1
  }
  next()
})

// Compare password method
userSchema.methods.comparePassword = async function (candidatePassword) {
  if (!this.password) return false
  try {
    return await bcrypt.compare(candidatePassword, this.password)
  } catch (error) {
    throw new Error("Password comparison failed")
  }
}

// Generate JWT token
userSchema.methods.generateAuthToken = function () {
  return jwt.sign(
    {
      id: this._id,
      email: this.email,
      displayName: this.displayName,
      isVerified: this.accountStatus.isVerified,
    },
    process.env.JWT_SECRET || "vird_secret_key_2024",
    {
      expiresIn: process.env.JWT_EXPIRE || "7d",
      issuer: "vird-app",
      audience: "vird-users",
    },
  )
}

// Generate refresh token
userSchema.methods.generateRefreshToken = function () {
  const payload = {
    id: this._id,
    type: "refresh",
  }

  return jwt.sign(payload, process.env.JWT_REFRESH_SECRET || process.env.JWT_SECRET, {
    expiresIn: "30d",
    issuer: "vird-app",
    audience: "vird-users",
  })
}

// Increment login attempts
userSchema.methods.incLoginAttempts = function () {
  // If we have a previous lock that has expired, restart at 1
  if (this.accountStatus.lockUntil && this.accountStatus.lockUntil < Date.now()) {
    return this.updateOne({
      $unset: { "accountStatus.lockUntil": 1 },
      $set: { "accountStatus.loginAttempts": 1 },
    })
  }

  const updates = { $inc: { "accountStatus.loginAttempts": 1 } }

  // Lock account after 5 failed attempts for 2 hours
  if (this.accountStatus.loginAttempts + 1 >= 5 && !this.isLocked) {
    updates.$set = { "accountStatus.lockUntil": Date.now() + 2 * 60 * 60 * 1000 } // 2 hours
  }

  return this.updateOne(updates)
}

// Reset login attempts
userSchema.methods.resetLoginAttempts = function () {
  return this.updateOne({
    $unset: {
      "accountStatus.loginAttempts": 1,
      "accountStatus.lockUntil": 1,
    },
    $set: { "accountStatus.lastLogin": Date.now() },
  })
}

// Update user stats
userSchema.methods.updateStats = async function (type = "message") {
  try {
    if (type === "message") {
      this.stats.totalMessages += 1
    } else if (type === "chat") {
      this.stats.totalChats += 1
    } else if (type === "post") {
      this.stats.totalPosts += 1
    } else if (type === "prayer") {
      this.stats.totalPrayers += 1
    } else if (type === "dhikr") {
      this.stats.totalDhikr += 1
    } else if (type === "chatMessage") {
      this.stats.totalChatMessages += 1
    } else if (type === "joinedCommunity") {
      this.stats.joinedCommunities += 1
    } else if (type === "wisdomRead") {
      this.stats.wisdomRead += 1
    }

    this.stats.lastActive = new Date()
    await this.save()
  } catch (error) {
    console.error("Error updating user stats:", error)
  }
}

// Add device token
userSchema.methods.addDeviceToken = async function (token, platform) {
  try {
    // Remove existing token if it exists
    this.deviceTokens = this.deviceTokens.filter((dt) => dt.token !== token)

    // Add new token
    this.deviceTokens.push({
      token,
      platform,
      createdAt: new Date(),
    })

    // Keep only the last 5 tokens
    if (this.deviceTokens.length > 5) {
      this.deviceTokens = this.deviceTokens.slice(-5)
    }

    await this.save()
  } catch (error) {
    console.error("Error adding device token:", error)
  }
}

// Remove device token
userSchema.methods.removeDeviceToken = async function (token) {
  try {
    this.deviceTokens = this.deviceTokens.filter((dt) => dt.token !== token)
    await this.save()
  } catch (error) {
    console.error("Error removing device token:", error)
  }
}

// Get active device tokens
userSchema.methods.getActiveDeviceTokens = function () {
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000)
  return this.deviceTokens.filter((dt) => dt.createdAt > thirtyDaysAgo)
}

// Static method to find users by email
userSchema.statics.findByEmail = function (email) {
  return this.findOne({ email: email.toLowerCase().trim() }).select("+password")
}

// Static method to get active users
userSchema.statics.getActiveUsers = function (limit = 10) {
  return this.find({ "accountStatus.isActive": true }).sort({ "stats.lastActive": -1 }).limit(limit)
}

// Static method to get user statistics
userSchema.statics.getUserStats = async function () {
  const totalUsers = await this.countDocuments()
  const activeUsers = await this.countDocuments({ "accountStatus.isActive": true })
  const verifiedUsers = await this.countDocuments({ "accountStatus.isVerified": true })
  const onlineUsers = await this.countDocuments({
    "stats.lastActive": { $gte: new Date(Date.now() - 5 * 60 * 1000) },
  })

  return {
    totalUsers,
    activeUsers,
    verifiedUsers,
    onlineUsers,
    inactiveUsers: totalUsers - activeUsers,
  }
}

module.exports = mongoose.model("User", userSchema)
