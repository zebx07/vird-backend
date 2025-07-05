const mongoose = require("mongoose")

const deviceTokenSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    token: {
      type: String,
      required: true,
      unique: true,
    },
    platform: {
      type: String,
      required: true,
      enum: ["ios", "android", "web"],
    },
    isActive: {
      type: Boolean,
      default: true,
      index: true,
    },
    lastUsed: {
      type: Date,
      default: Date.now,
    },
    appVersion: String,
    deviceInfo: {
      model: String,
      osVersion: String,
      appVersion: String,
    },
  },
  {
    timestamps: true,
  },
)

// Index for better query performance
deviceTokenSchema.index({ userId: 1, isActive: 1 })
deviceTokenSchema.index({ token: 1 })

module.exports = mongoose.model("DeviceToken", deviceTokenSchema)
