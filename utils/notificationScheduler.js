const cron = require("node-cron")
const Notification = require("../models/Notification")
const { sendNotificationToUser } = require("../controllers/notificationController")

// Schedule notifications to be sent
const startNotificationScheduler = () => {
  // Check for pending notifications every minute
  cron.schedule("* * * * *", async () => {
    try {
      const now = new Date()
      const pendingNotifications = await Notification.find({
        scheduledFor: { $lte: now },
        isSent: false,
        status: "pending",
      }).populate("userId")

      for (const notification of pendingNotifications) {
        try {
          await sendNotificationToUser(notification.userId._id, notification)
          console.log(`Sent scheduled notification: ${notification.title}`)
        } catch (error) {
          console.error(`Failed to send notification ${notification._id}:`, error)
          notification.status = "failed"
          notification.errorMessage = error.message
          notification.retryCount += 1
          await notification.save()
        }
      }
    } catch (error) {
      console.error("Error in notification scheduler:", error)
    }
  })

  // Create daily Islamic reminders
  cron.schedule("0 7 * * *", async () => {
    await createDailyIslamicReminders()
  })

  // Create prayer time reminders
  cron.schedule("0 */6 * * *", async () => {
    await createPrayerTimeReminders()
  })

  // Create Friday reminders
  cron.schedule("0 9 * * 5", async () => {
    await createFridayReminders()
  })

  console.log("Notification scheduler started")
}

const createDailyIslamicReminders = async () => {
  try {
    const User = require("../models/User")
    const users = await User.find({ isActive: true }).select("_id")

    const reminders = [
      {
        title: "🌅 Morning Dhikr",
        body: "Start your day with morning adhkar and remembrance of Allah",
        type: "daily_reminder",
        scheduledFor: new Date(Date.now() + 60 * 60 * 1000), // 1 hour from now
      },
      {
        title: "📖 Quran Reading",
        body: "Take a moment to read and reflect on the Quran",
        type: "quran_reading",
        scheduledFor: new Date(Date.now() + 2 * 60 * 60 * 1000), // 2 hours from now
      },
    ]

    for (const user of users) {
      for (const reminder of reminders) {
        await Notification.create({
          userId: user._id,
          ...reminder,
        })
      }
    }

    console.log(`Created daily reminders for ${users.length} users`)
  } catch (error) {
    console.error("Error creating daily Islamic reminders:", error)
  }
}

const createPrayerTimeReminders = async () => {
  try {
    const User = require("../models/User")
    const users = await User.find({ isActive: true }).select("_id")

    // This is a simplified version - in production, you'd calculate actual prayer times
    const prayers = [
      { name: "Fajr", hour: 5, minute: 30, emoji: "🌅" },
      { name: "Dhuhr", hour: 12, minute: 30, emoji: "☀️" },
      { name: "Asr", hour: 15, minute: 30, emoji: "🌤️" },
      { name: "Maghrib", hour: 18, minute: 30, emoji: "🌅" },
      { name: "Isha", hour: 20, minute: 0, emoji: "🌙" },
    ]

    for (const user of users) {
      for (const prayer of prayers) {
        const scheduledTime = new Date()
        scheduledTime.setHours(prayer.hour, prayer.minute, 0, 0)

        // If time has passed today, schedule for tomorrow
        if (scheduledTime <= new Date()) {
          scheduledTime.setDate(scheduledTime.getDate() + 1)
        }

        await Notification.create({
          userId: user._id,
          title: `${prayer.emoji} ${prayer.name} Time`,
          body: `Time for ${prayer.name} prayer. Don't miss this blessed time`,
          type: "prayer_time",
          scheduledFor: scheduledTime,
          recurring: {
            enabled: true,
            frequency: "daily",
          },
        })
      }
    }

    console.log(`Created prayer time reminders for ${users.length} users`)
  } catch (error) {
    console.error("Error creating prayer time reminders:", error)
  }
}

const createFridayReminders = async () => {
  try {
    const User = require("../models/User")
    const users = await User.find({ isActive: true }).select("_id")

    for (const user of users) {
      await Notification.create({
        userId: user._id,
        title: "🕌 Jumma Mubarak!",
        body: "Remember to read Surah Al-Kahf and prepare for Jumma prayer",
        type: "special_event",
        scheduledFor: new Date(Date.now() + 30 * 60 * 1000), // 30 minutes from now
      })
    }

    console.log(`Created Friday reminders for ${users.length} users`)
  } catch (error) {
    console.error("Error creating Friday reminders:", error)
  }
}

module.exports = {
  startNotificationScheduler,
  createDailyIslamicReminders,
  createPrayerTimeReminders,
  createFridayReminders,
}
