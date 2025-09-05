const express = require('express');
const router = express.Router();
const UserProgress = require('../models/UserProgress');
const { authenticateToken } = require('../middleware/auth');

// Get user progress
router.get('/', authenticateToken, async (req, res) => {
  try {
    const progress = await UserProgress.findOne({ userId: req.user.id });

    if (!progress) {
      return res.status(404).json({ message: 'Progress not found' });
    }

    res.json({
      streakDays: progress.streakDays,
      totalDhikrCount: progress.totalDhikrCount,
      nextMilestone: progress.milestones.find(m => m > progress.totalDhikrCount) || null,
      achievements: progress.achievements
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Record dhikr activity
router.post('/dhikr', authenticateToken, async (req, res) => {
  try {
    const { count = 1 } = req.body;

    let progress = await UserProgress.findOne({ userId: req.user.id });

    if (!progress) {
      progress = new UserProgress({ userId: req.user.id });
    }

    // Update streak and dhikr count
    await progress.updateStreak();
    await progress.incrementDhikr(parseInt(count));

    res.json({
      streakDays: progress.streakDays,
      totalDhikrCount: progress.totalDhikrCount,
      message: 'Dhikr recorded successfully'
    });
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

// Reset streak (for testing or manual adjustment)
router.patch('/reset-streak', authenticateToken, async (req, res) => {
  try {
    const progress = await UserProgress.findOneAndUpdate(
      { userId: req.user.id },
      { streakDays: 0 },
      { new: true }
    );

    res.json(progress);
  } catch (err) {
    res.status(500).json({ message: err.message });
  }
});

module.exports = router;
