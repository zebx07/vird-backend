// utils/progressScheduler.js
const UserProgress = require('../models/UserProgress');

const initializeProgressTracking = () => {  // renamed
  setInterval(async () => {
    const today = new Date().toDateString();
    try {
      const allUsers = await UserProgress.find();
      for (const userProgress of allUsers) {
        const lastActivity = userProgress.lastActivityDate.toDateString();
        if (lastActivity !== today) {
          userProgress.streakDays = 0;
          await userProgress.save();
          console.log(`Reset streak for user: ${userProgress.userId}`);
        }
      }
    } catch (err) {
      console.error('Error in progress scheduler:', err);
    }
  }, 24 * 60 * 60 * 1000);
};

module.exports = { initializeProgressTracking };
