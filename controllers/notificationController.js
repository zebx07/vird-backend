// controllers/notificationController.js
const Notification = require("../models/Notification");
const DeviceToken = require("../models/DeviceToken");
const User = require("../models/User");
const { sendPushNotification } = require("../utils/pushNotificationService");

// ==================== HELPER FUNCTIONS ==================== //
const sendNotificationToUser = async (userId, notificationData) => {
  try {
    const deviceTokens = await DeviceToken.find({ userId, isActive: true });
    if (!deviceTokens.length) {
      console.log(`No active devices for user ${userId}`);
      return;
    }

    await Promise.allSettled(
      deviceTokens.map(device =>
        sendPushNotification({
          token: device.token,
          title: notificationData.title,
          body: notificationData.body,
          data: notificationData.payload || {},
          platform: device.platform
        })
      )
    );

    if (notificationData._id) await notificationData.markAsSent();
  } catch (error) {
    console.error("Notification send error:", error);
  }
};

// ==================== CONTROLLER FUNCTIONS ==================== //

// 1. Get User Notifications
const getNotifications = async (req, res) => {
  try {
    const { page = 1, limit = 20, type, unreadOnly } = req.query;
    const query = { userId: req.user.id };

    if (type) query.type = type;
    if (unreadOnly === "true") query.isRead = false;

    const [notifications, total, unreadCount] = await Promise.all([
      Notification.find(query)
        .sort({ createdAt: -1 })
        .limit(limit * 1)
        .skip((page - 1) * limit),
      Notification.countDocuments(query),
      Notification.countDocuments({ ...query, isRead: false })
    ]);

    res.json({
      success: true,
      data: {
        notifications,
        unreadCount,
        pagination: {
          currentPage: +page,
          totalPages: Math.ceil(total / limit),
          total,
          hasNext: page * limit < total,
          hasPrev: page > 1
        }
      }
    });
  } catch (error) {
    console.error("Get notifications error:", error);
    res.status(500).json({ success: false, message: "Failed to get notifications" });
  }
};

// 2. Mark as Read
const markAsRead = async (req, res) => {
  try {
    const notification = await Notification.findOneAndUpdate(
      { _id: req.params.id, userId: req.user.id },
      { isRead: true, readAt: new Date() },
      { new: true }
    );

    if (!notification) {
      return res.status(404).json({ success: false, message: "Notification not found" });
    }

    res.json({ success: true, data: notification });
  } catch (error) {
    console.error("Mark as read error:", error);
    res.status(500).json({ success: false, message: "Failed to mark as read" });
  }
};

// 3. Mark All as Read
const markAllAsRead = async (req, res) => {
  try {
    await Notification.updateMany(
      { userId: req.user.id, isRead: false },
      { $set: { isRead: true, readAt: new Date() } }
    );

    res.json({ success: true, message: "All notifications marked as read" });
  } catch (error) {
    console.error("Mark all read error:", error);
    res.status(500).json({ success: false, message: "Failed to mark all as read" });
  }
};

// 4. Create Notification
const createNotification = async (req, res) => {
  try {
    const { title, body, type, scheduledFor, payload } = req.body;

    if (!title || !body || !type) {
      return res.status(400).json({
        success: false,
        message: "Title, body and type are required"
      });
    }

    const notification = await Notification.create({
      userId: req.user.id,
      title,
      body,
      type,
      scheduledFor: scheduledFor || new Date(),
      payload: payload || {}
    });

    if (!scheduledFor || new Date(scheduledFor) <= new Date()) {
      await sendNotificationToUser(req.user.id, notification);
    }

    res.status(201).json({ success: true, data: notification });
  } catch (error) {
    console.error("Create notification error:", error);
    res.status(500).json({ success: false, message: "Failed to create notification" });
  }
};

// 5. Register Device
const registerDevice = async (req, res) => {
  try {
    const { deviceToken, platform } = req.body;

    if (!deviceToken || !platform) {
      return res.status(400).json({
        success: false,
        message: "Device token and platform are required"
      });
    }

    const device = await DeviceToken.findOneAndUpdate(
      { token: deviceToken },
      {
        userId: req.user.id,
        platform,
        isActive: true,
        lastUsed: new Date()
      },
      { upsert: true, new: true }
    );

    res.json({ success: true, data: device });
  } catch (error) {
    console.error("Device registration error:", error);
    res.status(500).json({ success: false, message: "Failed to register device" });
  }
};

// 6. Create Personal Reminder
const createPersonalReminder = async (req, res) => {
  try {
    const { title, body, scheduledTime } = req.body;

    if (!title || !body || !scheduledTime) {
      return res.status(400).json({
        success: false,
        message: "Title, body and scheduled time are required"
      });
    }

    const reminder = await Notification.create({
      userId: req.user.id,
      title,
      body,
      type: "reminder",
      scheduledFor: new Date(scheduledTime),
      priority: "high"
    });

    res.status(201).json({ success: true, data: reminder });
  } catch (error) {
    console.error("Create reminder error:", error);
    res.status(500).json({ success: false, message: "Failed to create reminder" });
  }
};

// 7. Send to Specific User
const sendNotificationToSpecificUser = async (req, res) => {
  try {
    const { title, body, type = "system", payload } = req.body;
    const { userId } = req.params;

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    const notification = await Notification.create({
      userId,
      title,
      body,
      type,
      payload: payload || {},
      priority: "high"
    });

    await sendNotificationToUser(userId, notification);
    res.json({ success: true, data: notification });
  } catch (error) {
    console.error("Send to user error:", error);
    res.status(500).json({ success: false, message: "Failed to send notification" });
  }
};

const sendBroadcastNotification = async (req, res) => {
  try {
    const { title, body, type = "broadcast", payload } = req.body;

    const users = await User.find({ isActive: true }).select("_id");
    if (!users.length) {
      return res.status(404).json({ success: false, message: "No active users found" });
    }

    const notifications = await Notification.insertMany(
      users.map(user => ({
        userId: user._id,
        title,
        body,
        type,
        payload: payload || {}
      }))
    );

    await Promise.allSettled(
      users.map(user =>
        sendNotificationToUser(user._id, { title, body, type, payload })
      )
    );

    res.json({
      success: true,
      data: { sentCount: notifications.length }
    });
  } catch (error) {
    console.error("Broadcast error:", error);
    res.status(500).json({ success: false, message: "Failed to broadcast" });
  }
};

// 9. Delete Notification
const deleteNotification = async (req, res) => {
  try {
    const notification = await Notification.findOneAndDelete({
      _id: req.params.id,
      userId: req.user.id
    });

    if (!notification) {
      return res.status(404).json({ success: false, message: "Notification not found" });
    }

    res.json({ success: true, message: "Notification deleted" });
  } catch (error) {
    console.error("Delete error:", error);
    res.status(500).json({ success: false, message: "Failed to delete" });
  }
};

// 10. Delete Chat Notification (NEW)
const deleteChat = async (req, res) => {
  try {
    const deleted = await Notification.findOneAndDelete({
      _id: req.params.id,
      userId: req.user.id,
      type: "chat"
    });

    if (!deleted) {
      return res.status(404).json({ success: false, message: "Chat notification not found" });
    }

    res.json({ success: true, message: "Chat notification deleted" });
  } catch (error) {
    console.error("Delete chat error:", error);
    res.status(500).json({ success: false, message: "Failed to delete chat" });
  }
};

// 11. Toggle Favorite (NEW)
const toggleFavorite = async (req, res) => {
  try {
    const notification = await Notification.findOne({
      _id: req.params.id,
      userId: req.user.id
    });

    if (!notification) {
      return res.status(404).json({ success: false, message: "Notification not found" });
    }

    notification.isFavorite = !notification.isFavorite;
    await notification.save();

    res.json({
      success: true,
      message: notification.isFavorite ? "Added to favorites" : "Removed from favorites",
      data: notification
    });
  } catch (error) {
    console.error("Toggle favorite error:", error);
    res.status(500).json({ success: false, message: "Failed to toggle favorite" });
  }
};

// ==================== EXPORTS ==================== //
module.exports = {
  getNotifications,
  markAsRead,
  markAllAsRead,
  createNotification,
  registerDevice,
  createPersonalReminder,
  sendNotificationToSpecificUser,
  sendBroadcastNotification,
  deleteNotification,
  deleteChat,           // ✅ make sure this is here
  toggleFavorite,       // ✅ make sure this is here
  sendNotificationToUser,
};
