const mongoose = require("mongoose");

const chatSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    title: {
      type: String,
      default: "New Conversation",
      maxlength: [100, "Title cannot exceed 100 characters"],
    },
    messages: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Message",
      },
    ],
    metadata: {
      totalMessages: {
        type: Number,
        default: 0,
      },
      lastMessageAt: {
        type: Date,
        default: Date.now,
      },
      mood: {
        type: String,
        default: "neutral",
      },
      topics: [
        {
          type: String,
        },
      ],
      isActive: {
        type: Boolean,
        default: true,
      },
      isFavorite: {
        type: Boolean,
        default: false,
      },
    },
  },
  {
    timestamps: true,
  }
);

// Indexes for better query performance
chatSchema.index({ userId: 1, createdAt: -1 });
chatSchema.index({ "metadata.lastMessageAt": -1 });
chatSchema.index({ userId: 1, "metadata.isFavorite": 1 });

// Update chat metadata
chatSchema.methods.updateMetadata = async function (messageData) {
  this.metadata.totalMessages += 1;
  this.metadata.lastMessageAt = new Date();

  if (messageData.mood) {
    this.metadata.mood = messageData.mood;
  }

  if (messageData.topics && messageData.topics.length > 0) {
    // Add unique topics
    const existingTopics = this.metadata.topics || [];
    const newTopics = messageData.topics.filter((topic) => !existingTopics.includes(topic));
    this.metadata.topics = [...existingTopics, ...newTopics];
  }

  await this.save();
};

module.exports = mongoose.model("Chat", chatSchema);