const mongoose = require("mongoose")

const messageSchema = new mongoose.Schema(
  {
    chatId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Chat",
      required: true,
      index: true,
    },
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    content: {
      type: String,
      required: [true, "Message content is required"],
      maxlength: [5000, "Message cannot exceed 5000 characters"],
    },
    isUser: {
      type: Boolean,
      required: true,
      default: true,
    },
    metadata: {
      mood: {
        type: String,
        default: "neutral",
      },
      topics: [
        {
          type: String,
        },
      ],
      sentiment: {
        type: String,
        enum: ["positive", "negative", "neutral"],
        default: "neutral",
      },
      responseTime: {
        type: Number, // in milliseconds
        default: 0,
      },
      isFavorite: {
        type: Boolean,
        default: false,
      },
    },
    timestamp: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  },
)

// Index for better query performance
messageSchema.index({ chatId: 1, timestamp: 1 })
messageSchema.index({ userId: 1, timestamp: -1 })
messageSchema.index({ "metadata.isFavorite": 1 })

module.exports = mongoose.model("Message", messageSchema)
