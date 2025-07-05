console.log("chatController loaded ✅")

const Chat = require("../models/Chat")
const Message = require("../models/Message")
const User = require("../models/User")
const { generateSpiritualResponse } = require("../utils/generateResponse")

// @desc    Send a message and get AI response
// @route   POST /api/chat
// @access  Public (with optional auth)
const sendMessage = async (req, res) => {
  try {
    const { userId, message, mood, conversationHistory } = req.body

    // Validation
    if (!message || message.trim().length === 0) {
      return res.status(400).json({
        success: false,
        message: "Message content is required",
      })
    }

    if (message.length > 5000) {
      return res.status(400).json({
        success: false,
        message: "Message too long (max 5000 characters)",
      })
    }

    let user = null
    let chat = null

    // If user is authenticated, save to database
    if (req.user) {
      user = req.user

      // Find or create active chat for user
      chat = await Chat.findOne({
        userId: user._id,
        "metadata.isActive": true,
      }).sort({ "metadata.lastMessageAt": -1 })

      if (!chat) {
        chat = await Chat.create({
          userId: user._id,
          title: message.substring(0, 50) + (message.length > 50 ? "..." : ""),
          messages: [],
        })
      }
    }

    // Generate AI response
    const startTime = Date.now()
    const botReply = await generateSpiritualResponse(message, {
      mood,
      conversationHistory,
      userName: user?.name,
      userGender: user?.gender,
    })
    const responseTime = Date.now() - startTime

    // Save messages to database if user is authenticated
    if (user && chat) {
      // Save user message
      const userMessage = await Message.create({
        chatId: chat._id,
        userId: user._id,
        content: message.trim(),
        isUser: true,
        metadata: {
          mood: mood || "neutral",
          topics: extractTopics(message),
        },
      })

      // Save bot response
      const botMessage = await Message.create({
        chatId: chat._id,
        userId: user._id,
        content: botReply,
        isUser: false,
        metadata: {
          mood: mood || "neutral",
          responseTime,
          topics: extractTopics(message),
        },
      })

      // Update chat with new messages
      chat.messages.push(userMessage._id, botMessage._id)
      await chat.updateMetadata({
        mood,
        topics: extractTopics(message),
      })

      // Update user stats
      await user.updateStats("message")
      await user.updateStats("message") // Count both user and bot messages
    }

    res.json({
      success: true,
      data: {
        botReply,
        messageId: chat ? chat._id : null,
        responseTime,
        timestamp: new Date().toISOString(),
      },
    })
  } catch (error) {
    console.error("Send message error:", error)
    res.status(500).json({
      success: false,
      message: "Server error processing message",
      error: process.env.NODE_ENV === "development" ? error.message : undefined,
    })
  }
}

// @desc    Get user's chat history
// @route   GET /api/chat/:userId
// @access  Private
const getChatHistory = async (req, res) => {
  try {
    const { userId } = req.params
    const { page = 1, limit = 20, chatId } = req.query

    // Verify user access
    if (req.user.id !== userId) {
      return res.status(403).json({
        success: false,
        message: "Access denied",
      })
    }

    const query = { userId }
    if (chatId) {
      query._id = chatId
    }

    // Get chats with pagination
    const chats = await Chat.find(query)
      .populate({
        path: "messages",
        options: {
          sort: { timestamp: 1 },
        },
      })
      .sort({ "metadata.lastMessageAt": -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit)

    const totalChats = await Chat.countDocuments(query)

    res.json({
      success: true,
      data: {
        chats,
        pagination: {
          currentPage: Number.parseInt(page),
          totalPages: Math.ceil(totalChats / limit),
          totalChats,
          hasNext: page * limit < totalChats,
          hasPrev: page > 1,
        },
      },
    })
  } catch (error) {
    console.error("Get chat history error:", error)
    res.status(500).json({
      success: false,
      message: "Server error getting chat history",
    })
  }
}

// @desc    Get specific chat messages
// @route   GET /api/chat/:userId/:chatId/messages
// @access  Private
const getChatMessages = async (req, res) => {
  try {
    const { userId, chatId } = req.params
    const { page = 1, limit = 50 } = req.query

    // Verify user access
    if (req.user.id !== userId) {
      return res.status(403).json({
        success: false,
        message: "Access denied",
      })
    }

    // Get messages with pagination
    const messages = await Message.find({ chatId, userId })
      .sort({ timestamp: 1 })
      .limit(limit * 1)
      .skip((page - 1) * limit)

    const totalMessages = await Message.countDocuments({ chatId, userId })

    res.json({
      success: true,
      data: {
        messages,
        pagination: {
          currentPage: Number.parseInt(page),
          totalPages: Math.ceil(totalMessages / limit),
          totalMessages,
          hasNext: page * limit < totalMessages,
          hasPrev: page > 1,
        },
      },
    })
  } catch (error) {
    console.error("Get chat messages error:", error)
    res.status(500).json({
      success: false,
      message: "Server error getting messages",
    })
  }
}

// @desc    Delete a chat
// @route   DELETE /api/chat/:userId/:chatId
// @access  Private
const deleteChat = async (req, res) => {
  try {
    const { userId, chatId } = req.params

    // Verify user access
    if (req.user.id !== userId) {
      return res.status(403).json({
        success: false,
        message: "Access denied",
      })
    }

    // Delete chat and associated messages
    await Message.deleteMany({ chatId, userId })
    await Chat.findOneAndDelete({ _id: chatId, userId })

    res.json({
      success: true,
      message: "Chat deleted successfully",
    })
  } catch (error) {
    console.error("Delete chat error:", error)
    res.status(500).json({
      success: false,
      message: "Server error deleting chat",
    })
  }
}

// @desc    Toggle favorite message
// @route   PUT /api/chat/message/:messageId/favorite
// @access  Private
const toggleFavorite = async (req, res) => {
  try {
    const { messageId } = req.params

    const message = await Message.findOne({
      _id: messageId,
      userId: req.user.id,
    })

    if (!message) {
      return res.status(404).json({
        success: false,
        message: "Message not found",
      })
    }

    message.metadata.isFavorite = !message.metadata.isFavorite
    await message.save()

    res.json({
      success: true,
      message: `Message ${message.metadata.isFavorite ? "added to" : "removed from"} favorites`,
      data: {
        messageId: message._id,
        isFavorite: message.metadata.isFavorite,
      },
    })
  } catch (error) {
    console.error("Toggle favorite error:", error)
    res.status(500).json({
      success: false,
      message: "Server error updating favorite",
    })
  }
}

// Helper function to extract topics from message (enhanced)
const extractTopics = (message) => {
  const topicKeywords = {
    // Spiritual topics
    prayer: ["prayer", "salah", "salat", "pray", "praying", "namaz", "dua", "dhikr", "worship"],
    quran: ["quran", "quraan", "verse", "ayah", "surah", "recitation", "reading", "memorize"],
    faith: ["faith", "iman", "belief", "believe", "islam", "muslim", "religion", "spiritual"],

    // Life topics
    family: ["family", "parents", "mother", "father", "mom", "dad", "siblings", "children", "marriage"],
    work: ["work", "job", "career", "boss", "colleague", "office", "business", "money", "salary"],
    health: ["sick", "illness", "disease", "pain", "doctor", "hospital", "medicine", "health"],
    relationships: ["friend", "friendship", "relationship", "love", "dating", "breakup", "conflict"],
    education: ["school", "university", "study", "exam", "student", "teacher", "learning", "grade"],

    // Emotional topics
    sadness: ["sad", "depressed", "down", "upset", "crying", "hurt", "pain", "heartbroken", "lonely"],
    anxiety: ["anxious", "worried", "stress", "fear", "scared", "nervous", "panic", "overwhelmed"],
    joy: ["happy", "joy", "excited", "blessed", "grateful", "thankful", "amazing", "wonderful"],
    anger: ["angry", "mad", "furious", "annoyed", "frustrated", "irritated", "rage"],

    // Random topics
    weather: ["weather", "rain", "sun", "cold", "hot", "snow", "storm", "climate"],
    food: ["food", "eat", "hungry", "cook", "recipe", "meal", "dinner", "lunch"],
    technology: ["phone", "computer", "internet", "app", "technology", "digital", "online"],
    travel: ["travel", "trip", "vacation", "journey", "visit", "country", "city", "place"],
    hobbies: ["hobby", "sport", "game", "music", "art", "book", "movie", "read"],

    // Serious religious matters (flagged for scholarly guidance)
    religious_ruling: ["fatwa", "haram", "halal", "ruling", "permissible", "forbidden", "islamic law"],
  }

  const lowerMessage = message.toLowerCase()
  const detectedTopics = []

  for (const [topic, keywords] of Object.entries(topicKeywords)) {
    if (keywords.some((keyword) => lowerMessage.includes(keyword))) {
      detectedTopics.push(topic)
    }
  }

  return detectedTopics.length > 0 ? detectedTopics : ["general"]
}
console.log("chatController loaded ✅")
console.log("Exporting controller functions ✅")

module.exports = {
  sendMessage,
  getChatHistory,
  getChatMessages,
  deleteChat,
  toggleFavorite,
}
