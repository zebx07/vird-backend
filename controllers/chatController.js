const Chat = require("../models/Chat");
const Message = require("../models/Message");
const User = require("../models/User");
const islamicResponseGenerator = require("../utils/islamicResponseGenerator");

// @desc    Send a message and get AI response
// @route   POST /api/chat/send
// @access  Public (with optional auth)
const sendMessage = async (req, res) => {
  try {
    const { message, mood, conversationHistory } = req.body;
    const userId = req.user?.id;

    // Validation
    if (!message || message.trim().length === 0) {
      return res.status(400).json({
        success: false,
        message: "Message content is required",
      });
    }

    if (message.length > 5000) {
      return res.status(400).json({
        success: false,
        message: "Message too long (max 5000 characters)",
      });
    }

    let user = null;
    let chat = null;

    // If user is authenticated, handle database operations
    if (req.user) {
      user = req.user;

      // Find or create active chat for user
      chat = await Chat.findOne({
        userId: user._id,
        "metadata.isActive": true,
      }).sort({ "metadata.lastMessageAt": -1 });

      if (!chat) {
        chat = await Chat.create({
          userId: user._id,
          title: generateChatTitle(message),
          messages: [],
        });
      }
    }

    // Get recent conversation history from database if user is authenticated
    let recentHistory = conversationHistory || [];
    if (user && chat && recentHistory.length === 0) {
      const recentMessages = await Message.find({ chatId: chat._id })
        .sort({ timestamp: -1 })
        .limit(6) // Get last 6 messages (3 exchanges)
        .select('content isUser timestamp');

      recentHistory = recentMessages.reverse().map(msg => ({
        content: msg.content,
        isUser: msg.isUser,
        timestamp: msg.timestamp
      }));
    }

    // Generate AI response with enhanced context
    const startTime = Date.now();
    const botReply = await islamicResponseGenerator.generateResponse(message, {
      userId: userId,
      conversationHistory: recentHistory,
      mood: mood,
      userName: user?.name,
      userGender: user?.gender,
    });
    const responseTime = Date.now() - startTime;

    // Save messages to database if user is authenticated
    if (user && chat) {
      try {
        // Save user message
        const userMessage = await Message.create({
          chatId: chat._id,
          userId: user._id,
          content: message.trim(),
          isUser: true,
          metadata: {
            mood: mood || "neutral",
            topics: extractTopics(message),
            timestamp: new Date(),
          },
        });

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
            timestamp: new Date(),
          },
        });

        // Update chat with new messages
        chat.messages.push(userMessage._id, botMessage._id);
        await chat.updateMetadata({
          mood,
          topics: extractTopics(message),
        });

        // Update user stats
        await user.updateStats("message");
        await user.updateStats("message"); // Count both user and bot messages
      } catch (dbError) {
        console.error("Database save error:", dbError);
        // Continue with response even if DB save fails
      }
    }

    res.json({
      success: true,
      data: {
        botReply,
        messageId: chat?._id || null,
        responseTime,
        timestamp: new Date().toISOString(),
        topics: extractTopics(message),
      },
    });

  } catch (error) {
    console.error("Send message error:", error);

    // Provide fallback response even on error
    const fallbackResponse = `السلام عليكم

I apologize, but I'm experiencing some technical difficulties. However, remember that Allah is always with you.

"وَمَن يَتَوَكَّلْ عَلَى اللَّهِ فَهُوَ حَسْبُهُ"
*"And whoever relies upon Allah - then He is sufficient for him"* (Quran 65:3)

Please try again in a moment. May Allah ease your affairs. آمين`;

    res.status(200).json({
      success: true,
      data: {
        botReply: fallbackResponse,
        messageId: null,
        responseTime: 0,
        timestamp: new Date().toISOString(),
        isError: true,
      },
    });
  }
};

// Helper function to generate chat title from first message
const generateChatTitle = (message) => {
  const cleanMessage = message.trim();
  if (cleanMessage.length <= 50) {
    return cleanMessage;
  }

  // Try to cut at word boundary
  const truncated = cleanMessage.substring(0, 47);
  const lastSpace = truncated.lastIndexOf(' ');

  if (lastSpace > 20) {
    return truncated.substring(0, lastSpace) + "...";
  }

  return truncated + "...";
};

// Enhanced topic extraction
const extractTopics = (message) => {
  const topicKeywords = {
    // Spiritual topics
    prayer: ["prayer", "salah", "salat", "pray", "praying", "namaz", "dua", "dhikr", "worship", "qibla", "wudu", "ablution"],
    quran: ["quran", "quraan", "verse", "ayah", "surah", "recitation", "reading", "memorize", "tajweed", "tafsir"],
    faith: ["faith", "iman", "belief", "believe", "islam", "muslim", "religion", "spiritual", "allah", "prophet"],
    hadith: ["hadith", "sunnah", "prophet", "muhammad", "tradition", "saying"],

    // Life topics
    family: ["family", "parents", "mother", "father", "mom", "dad", "siblings", "children", "marriage", "spouse", "wife", "husband"],
    work: ["work", "job", "career", "boss", "colleague", "office", "business", "money", "salary", "employment"],
    health: ["sick", "illness", "disease", "pain", "doctor", "hospital", "medicine", "health", "treatment"],
    relationships: ["friend", "friendship", "relationship", "love", "dating", "breakup", "conflict", "social"],
    education: ["school", "university", "study", "exam", "student", "teacher", "learning", "grade", "knowledge"],

    // Emotional topics
    sadness: ["sad", "depressed", "down", "upset", "crying", "hurt", "pain", "heartbroken", "lonely", "grief"],
    anxiety: ["anxious", "worried", "stress", "fear", "scared", "nervous", "panic", "overwhelmed", "tension"],
    joy: ["happy", "joy", "excited", "blessed", "grateful", "thankful", "amazing", "wonderful", "celebration"],
    anger: ["angry", "mad", "furious", "annoyed", "frustrated", "irritated", "rage", "upset"],

    // Islamic practices
    hajj: ["hajj", "pilgrimage", "mecca", "kaaba", "umrah", "pilgrimage"],
    ramadan: ["ramadan", "fasting", "iftar", "suhur", "tarawih", "laylatul qadr"],
    zakat: ["zakat", "charity", "sadaqah", "donation", "giving", "poor"],

    // Serious topics requiring scholar guidance
    religious_ruling: ["fatwa", "haram", "halal", "ruling", "permissible", "forbidden", "islamic law", "sharia", "fiqh"],
    marriage_issues: ["divorce", "marriage contract", "nikah", "mahr", "dowry"],
    financial: ["interest", "riba", "loan", "mortgage", "investment", "business partnership"],
    inheritance: ["inheritance", "will", "estate", "legacy"],
  };

  const lowerMessage = message.toLowerCase();
  const detectedTopics = [];

  for (const [topic, keywords] of Object.entries(topicKeywords)) {
    if (keywords.some((keyword) => lowerMessage.includes(keyword))) {
      detectedTopics.push(topic);
    }
  }

  return detectedTopics.length > 0 ? detectedTopics : ["general"];
};

// Rest of your existing functions remain the same...
const getChatHistory = async (req, res) => {
  try {
    const { userId } = req.params;
    const { page = 1, limit = 20, chatId } = req.query;

    // Verify user access
    if (req.user.id !== userId) {
      return res.status(403).json({
        success: false,
        message: "Access denied",
      });
    }

    const query = { userId };
    if (chatId) {
      query._id = chatId;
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
      .skip((page - 1) * limit);

    const totalChats = await Chat.countDocuments(query);

    res.json({
      success: true,
      data: {
        chats,
        pagination: {
          currentPage: parseInt(page),
          totalPages: Math.ceil(totalChats / limit),
          totalChats,
          hasNext: page * limit < totalChats,
          hasPrev: page > 1,
        },
      },
    });
  } catch (error) {
    console.error("Get chat history error:", error);
    res.status(500).json({
      success: false,
      message: "Server error getting chat history",
    });
  }
};

const getChatMessages = async (req, res) => {
  try {
    const { chatId } = req.params;
    const { page = 1, limit = 50 } = req.query;

    // Verify user access
    const chat = await Chat.findOne({ _id: chatId, userId: req.user.id });
    if (!chat) {
      return res.status(404).json({
        success: false,
        message: "Chat not found",
      });
    }

    // Get messages with pagination
    const messages = await Message.find({ chatId, userId: req.user.id })
      .sort({ timestamp: 1 })
      .limit(limit * 1)
      .skip((page - 1) * limit);

    const totalMessages = await Message.countDocuments({ chatId, userId: req.user.id });

    res.json({
      success: true,
      data: {
        messages,
        pagination: {
          currentPage: parseInt(page),
          totalPages: Math.ceil(totalMessages / limit),
          totalMessages,
          hasNext: page * limit < totalMessages,
          hasPrev: page > 1,
        },
      },
    });
  } catch (error) {
    console.error("Get chat messages error:", error);
    res.status(500).json({
      success: false,
      message: "Server error getting messages",
    });
  }
};

const deleteChat = async (req, res) => {
  try {
    const { chatId } = req.params;

    // Verify user access
    const chat = await Chat.findOne({ _id: chatId, userId: req.user.id });
    if (!chat) {
      return res.status(404).json({
        success: false,
        message: "Chat not found",
      });
    }

    // Delete chat and associated messages
    await Message.deleteMany({ chatId, userId: req.user.id });
    await Chat.findOneAndDelete({ _id: chatId, userId: req.user.id });

    res.json({
      success: true,
      message: "Chat deleted successfully",
    });
  } catch (error) {
    console.error("Delete chat error:", error);
    res.status(500).json({
      success: false,
      message: "Server error deleting chat",
    });
  }
};

const toggleFavorite = async (req, res) => {
  try {
    const { chatId } = req.params;

    const chat = await Chat.findOne({
      _id: chatId,
      userId: req.user.id,
    });

    if (!chat) {
      return res.status(404).json({
        success: false,
        message: "Chat not found",
      });
    }

    chat.metadata.isFavorite = !chat.metadata.isFavorite;
    await chat.save();

    res.json({
      success: true,
      message: `Chat ${chat.metadata.isFavorite ? "added to" : "removed from"} favorites`,
      data: {
        chatId: chat._id,
        isFavorite: chat.metadata.isFavorite,
      },
    });
  } catch (error) {
    console.error("Toggle favorite error:", error);
    res.status(500).json({
      success: false,
      message: "Server error updating favorite",
    });
  }
};

module.exports = {
  sendMessage,
  getChatHistory,
  getChatMessages,
  deleteChat,
  toggleFavorite,
}