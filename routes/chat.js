const express = require("express");
const router = express.Router();

const {
  sendMessage,
  getChatHistory,
  getChatMessages,
  deleteChat,
  toggleFavorite,
} = require("../controllers/chatController");

const { protect, optionalAuth } = require("../middleware/auth");

// ✅ Actual route definitions
router.post("/send", protect, sendMessage); // For sending chat messages
router.get("/history/:userId", protect, getChatHistory); // Chat history with a user
router.get("/messages/:chatId", protect, getChatMessages); // Messages in a chat
router.delete("/:chatId", protect, deleteChat); // Delete a chat
router.post("/toggle-favorite/:chatId", protect, toggleFavorite); // Toggle favorite

module.exports = router;
