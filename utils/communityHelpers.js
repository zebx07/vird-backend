const { DuaWallPost, DhikrChain, UserProfile } = require("../models/Community")

// Calculate trending score for posts
const calculateTrendingScore = (post) => {
  const ageInHours = (new Date() - post.createdAt) / (1000 * 60 * 60)
  const engagementScore = post.prayerCount * 3 + post.commentCount * 2 + post.shareCount
  return engagementScore / Math.pow(ageInHours + 2, 1.5)
}

// Update trending scores for all posts
const updateTrendingScores = async () => {
  try {
    const posts = await DuaWallPost.find({ isReported: false })

    for (const post of posts) {
      const newScore = calculateTrendingScore(post)
      await DuaWallPost.findByIdAndUpdate(post._id, { trendingScore: newScore })
    }

    console.log(`Updated trending scores for ${posts.length} posts`)
  } catch (error) {
    console.error("Error updating trending scores:", error)
  }
}

// Check and update chain milestones
const checkChainMilestones = async (chainId) => {
  try {
    const chain = await DhikrChain.findOne({ chainId })
    if (!chain) return

    const milestonesAchieved = []

    for (const milestone of chain.milestones) {
      if (!milestone.achieved && chain.currentCount >= milestone.count) {
        milestone.achieved = true
        milestone.achievedAt = new Date()
        milestonesAchieved.push(milestone)
      }
    }

    if (milestonesAchieved.length > 0) {
      await chain.save()

      // Notify participants about milestone achievements
      for (const milestone of milestonesAchieved) {
        await notifyChainParticipants(chain, "milestone", {
          milestone: milestone.title,
          description: milestone.description,
        })
      }
    }

    return milestonesAchieved
  } catch (error) {
    console.error("Error checking chain milestones:", error)
    return []
  }
}

// Notify chain participants
const notifyChainParticipants = async (chain, type, data) => {
  try {
    // This would integrate with your notification service
    console.log(`Notifying ${chain.participants.length} participants about ${type}:`, data)

    // Example notification logic
    for (const participant of chain.participants) {
      // Send notification to participant.userId
      // This would use your existing notification service
    }
  } catch (error) {
    console.error("Error notifying chain participants:", error)
  }
}

// Clean up expired chains
const cleanupExpiredChains = async () => {
  try {
    const expiredChains = await DhikrChain.find({
      isActive: true,
      endDate: { $lt: new Date() },
    })

    for (const chain of expiredChains) {
      chain.isActive = false
      await chain.save()

      // Notify participants that chain has ended
      await notifyChainParticipants(chain, "expired", {
        finalCount: chain.currentCount,
        targetCount: chain.targetCount,
        completed: chain.currentCount >= chain.targetCount,
      })
    }

    console.log(`Deactivated ${expiredChains.length} expired chains`)
    return expiredChains.length
  } catch (error) {
    console.error("Error cleaning up expired chains:", error)
    return 0
  }
}

// Generate user level based on experience points
const calculateUserLevel = (experiencePoints) => {
  return Math.floor(experiencePoints / 1000) + 1
}

// Award experience points to user
const awardExperiencePoints = async (userId, points, reason) => {
  try {
    const user = await UserProfile.findOne({ userId })
    if (!user) return

    const oldLevel = user.level
    user.experiencePoints += points
    user.level = calculateUserLevel(user.experiencePoints)

    await user.save()

    // Check if user leveled up
    if (user.level > oldLevel) {
      // Notify user about level up
      console.log(`User ${userId} leveled up to level ${user.level}!`)
      // This would trigger a notification
    }

    console.log(`Awarded ${points} XP to user ${userId} for ${reason}`)
  } catch (error) {
    console.error("Error awarding experience points:", error)
  }
}

// Get personalized content recommendations
const getPersonalizedRecommendations = async (userId) => {
  try {
    const user = await UserProfile.findOne({ userId })
    if (!user) return { posts: [], chains: [] }

    // Get user's interests based on their activity
    const userPosts = await DuaWallPost.find({ authorId: userId }).select("tags mood")
    const userTags = [...new Set(userPosts.flatMap((post) => post.tags))]
    const userMoods = [...new Set(userPosts.map((post) => post.mood).filter(Boolean))]

    // Recommend posts based on similar tags and moods
    const recommendedPosts = await DuaWallPost.find({
      isReported: false,
      authorId: { $ne: userId },
      $or: [{ tags: { $in: userTags } }, { mood: { $in: userMoods } }],
    })
      .sort({ trendingScore: -1 })
      .limit(10)

    // Recommend active chains based on user's interests
    const recommendedChains = await DhikrChain.find({
      isActive: true,
      createdBy: { $ne: userId },
      "participants.userId": { $ne: userId },
      $or: [
        { tags: { $in: userTags } },
        { category: { $in: ["community", "healing"] } }, // Default categories
      ],
    })
      .sort({ priority: -1, createdAt: -1 })
      .limit(5)

    return {
      posts: recommendedPosts,
      chains: recommendedChains,
    }
  } catch (error) {
    console.error("Error getting personalized recommendations:", error)
    return { posts: [], chains: [] }
  }
}

// Moderate content using basic keyword filtering
const moderateContent = (content) => {
  const inappropriateWords = [
    "hate",
    "violence",
    "extremist",
    "terrorist",
    "kill",
    "death",
    "suicide",
    "self-harm",
    "drug",
    "alcohol",
    "gambling",
  ]

  const lowerContent = content.toLowerCase()
  const flaggedWords = inappropriateWords.filter((word) => lowerContent.includes(word))

  return {
    isAppropriate: flaggedWords.length === 0,
    flaggedWords,
    severity: flaggedWords.length > 2 ? "high" : flaggedWords.length > 0 ? "medium" : "low",
  }
}

// Generate daily community insights
const generateDailyInsights = async () => {
  try {
    const today = new Date()
    const yesterday = new Date(today.getTime() - 24 * 60 * 60 * 1000)

    const todaysPosts = await DuaWallPost.countDocuments({
      createdAt: { $gte: yesterday },
      isReported: false,
    })

    const todaysPrayers = await DuaWallPost.aggregate([
      { $match: { createdAt: { $gte: yesterday }, isReported: false } },
      { $group: { _id: null, total: { $sum: "$prayerCount" } } },
    ])

    const activeChains = await DhikrChain.countDocuments({
      isActive: true,
      endDate: { $gte: today },
    })

    const completedChains = await DhikrChain.countDocuments({
      isCompleted: true,
      completedAt: { $gte: yesterday },
    })

    const insights = {
      date: today.toISOString().split("T")[0],
      postsCreated: todaysPosts,
      prayersSent: todaysPrayers[0]?.total || 0,
      activeChainsCount: activeChains,
      chainsCompleted: completedChains,
      communityGrowth: {
        // This would compare with previous periods
        postsGrowth: 0, // Calculate percentage growth
        prayersGrowth: 0,
        chainsGrowth: 0,
      },
    }

    console.log("Daily community insights:", insights)
    return insights
  } catch (error) {
    console.error("Error generating daily insights:", error)
    return null
  }
}

// Validate post content
const validatePostContent = (content, type = "text") => {
  const errors = []

  if (!content || content.trim().length === 0) {
    errors.push("Content cannot be empty")
  }

  if (content.length > 2000) {
    errors.push("Content must be less than 2000 characters")
  }

  const moderation = moderateContent(content)
  if (!moderation.isAppropriate) {
    errors.push(`Content contains inappropriate words: ${moderation.flaggedWords.join(", ")}`)
  }

  return {
    isValid: errors.length === 0,
    errors,
    moderation,
  }
}

// Format chain progress for display
const formatChainProgress = (chain) => {
  const progressPercentage = (chain.currentCount / chain.targetCount) * 100
  const timeRemaining = chain.endDate - new Date()
  const daysRemaining = Math.ceil(timeRemaining / (1000 * 60 * 60 * 24))

  return {
    ...chain.toObject(),
    progressPercentage: Math.min(progressPercentage, 100),
    daysRemaining: Math.max(daysRemaining, 0),
    isExpired: timeRemaining <= 0,
    participantCount: chain.participants.length,
    averageContribution: chain.participants.length > 0 ? chain.currentCount / chain.participants.length : 0,
  }
}

module.exports = {
  calculateTrendingScore,
  updateTrendingScores,
  checkChainMilestones,
  notifyChainParticipants,
  cleanupExpiredChains,
  calculateUserLevel,
  awardExperiencePoints,
  getPersonalizedRecommendations,
  moderateContent,
  generateDailyInsights,
  validatePostContent,
  formatChainProgress,
}
