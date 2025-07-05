const express = require("express");
const {
  getNotifications,
  markAsRead,
  markAllAsRead,
  createNotification,
  registerDevice,
  createPersonalReminder,
  sendBroadcastNotification,
  sendNotificationToSpecificUser,
  deleteNotification,
  deleteChat,
  toggleFavorite
} = require("../controllers/notificationController");

const { authenticateToken } = require("../middleware/auth");

const router = express.Router();

// Debug logs to confirm all handlers are loaded
console.log("✅ getNotifications:", typeof getNotifications);
console.log("✅ markAsRead:", typeof markAsRead);
console.log("✅ markAllAsRead:", typeof markAllAsRead);
console.log("✅ createNotification:", typeof createNotification);
console.log("✅ registerDevice:", typeof registerDevice);
console.log("✅ createPersonalReminder:", typeof createPersonalReminder);
console.log("✅ sendBroadcastNotification:", typeof sendBroadcastNotification);
console.log("✅ sendNotificationToSpecificUser:", typeof sendNotificationToSpecificUser);
console.log("✅ deleteNotification:", typeof deleteNotification);
console.log("✅ deleteChat:", typeof deleteChat);
console.log("✅ toggleFavorite:", typeof toggleFavorite);

// Main notification routes (protected)
router.get("/", authenticateToken, getNotifications);
router.put("/:id/read", authenticateToken, markAsRead);
router.put("/read-all", authenticateToken, markAllAsRead);
router.post("/", authenticateToken, createNotification);
router.post("/register-device", authenticateToken, registerDevice);
router.post("/reminders", authenticateToken, createPersonalReminder);
router.delete("/:id", authenticateToken, deleteNotification);

// Admin / advanced functionality
router.post("/broadcast", authenticateToken, sendBroadcastNotification);
router.post("/send/:userId", authenticateToken, sendNotificationToSpecificUser);

// Extra features
router.delete("/chat/:id", authenticateToken, deleteChat);
router.put("/:id/favorite", authenticateToken, toggleFavorite);

module.exports = router;