const cron = require("node-cron")
const {
  updateTrendingScores,
  cleanupExpiredChains,
  generateDailyInsights,
  checkChainMilestones,
} = require("./communityHelpers")
const { DhikrChain, UserProfile, DuaWallPost } = require("../models/Community")

// Initialize all community-related scheduled tasks
const initializeCommunityScheduler = () => {
  console.log("🕐 Initializing community scheduler...")

  // Update trending scores every 30 minutes
  cron.schedule("*/30 * * * *", async () => {
    console.log("🔄 Updating trending scores...")
    try {
      await updateTrendingScores()
    } catch (error) {
      console.error("Error in trending scores update:", error)
    }
  })

  // Clean up expired chains every hour
  cron.schedule("0 * * * *", async () => {
    console.log("🧹 Cleaning up expired chains...")
    try {
      const cleanedCount = await cleanupExpiredChains()
      if (cleanedCount > 0) {
        console.log(`✅ Cleaned up ${cleanedCount} expired chains`)
      }
    } catch (error) {
      console.error("Error in chain cleanup:", error)
    }
  })

  // Generate daily insights at midnight
  cron.schedule("0 0 * * *", async () => {
    console.log("📊 Generating daily community insights...")
    try {
      await generateDailyInsights()
    } catch (error) {
      console.error("Error generating daily insights:", error)
    }
  })

  // Check for milestone achievements every 15 minutes
  cron.schedule("*/15 * * * *", async () => {
    console.log("🎯 Checking chain milestones...")
    try {
      const activeChains = await DhikrChain.find({ isActive: true }).select("chainId")

      for (const chain of activeChains) {
        await checkChainMilestones(chain.chainId)
      }
    } catch (error) {
      console.error("Error checking milestones:", error)
    }
  })

  // Weekly community statistics update (Sundays at 6 AM)
  cron.schedule("0 6 * * 0", async () => {
    console.log("📈 Generating weekly community statistics...")
    try {
      const weekAgo = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000)

      const weeklyStats = {
        newUsers: await UserProfile.countDocuments({ createdAt: { $gte: weekAgo } }),
        newPosts: await DuaWallPost.countDocuments({ createdAt: { $gte: weekAgo } }),
        newChains: await DhikrChain.countDocuments({ createdAt: { $gte: weekAgo } }),
        completedChains: await DhikrChain.countDocuments({
          completedAt: { $gte: weekAgo },
          isCompleted: true,
        }),
      }

      console.log("📊 Weekly stats:", weeklyStats)
    } catch (error) {
      console.error("Error generating weekly stats:", error)
    }
  })

  console.log("✅ Community scheduler initialized successfully")
}

module.exports = {
  initializeCommunityScheduler,
}
