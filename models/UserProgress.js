const mongoose = require('mongoose');

const UserProgressSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    unique: true
  },
  streakDays: {
    type: Number,
    default: 0
  },
  lastActivityDate: {
    type: Date,
    default: Date.now
  },
  totalDhikrCount: {
    type: Number,
    default: 0
  },
  milestones: [{
    type: Number,
    default: [1000, 5000, 10000]
  }],
  achievements: [{
    name: String,
    date: Date,
    description: String
  }]
}, { timestamps: true });

// Update streak when activity is recorded
UserProgressSchema.methods.updateStreak = function() {
  const today = new Date();
  const yesterday = new Date(today);
  yesterday.setDate(yesterday.getDate() - 1);

  // If last activity was yesterday, increment streak
  if (this.lastActivityDate.toDateString() === yesterday.toDateString()) {
    this.streakDays += 1;
  }
  // If last activity was today, do nothing
  else if (this.lastActivityDate.toDateString() !== today.toDateString()) {
    // Reset streak if broken
    this.streakDays = 1;
  }

  this.lastActivityDate = today;
  return this.save();
};

// Increment dhikr count and check milestones
UserProgressSchema.methods.incrementDhikr = function(count = 1) {
  this.totalDhikrCount += count;

  // Check for new milestones
  const milestonesReached = this.milestones.filter(m =>
    this.totalDhikrCount >= m &&
    !this.achievements.some(a => a.name === `${m} Dhikr`)
  );

  if (milestonesReached.length > 0) {
    milestonesReached.forEach(m => {
      this.achievements.push({
        name: `${m} Dhikr`,
        date: new Date(),
        description: `Completed ${m} dhikr`
      });
    });
  }

  return this.save();
};

module.exports = mongoose.model('UserProgress', UserProgressSchema);
