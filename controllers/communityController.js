const { v4: uuidv4 } = require("uuid")
const { UserProfile, DuaWallPost, DhikrChain, Comment, Follow, Reflection } = require("../models/Community")
const { generateSpiritualResponse } = require("../utils/generateResponse")

// User Profile Controllers
const createUserProfile = async (req, res) => {
  try {
    const { userId, name, email, bio } = req.body

    // Check if profile already exists
    const existingProfile = await UserProfile.findOne({ userId })
    if (existingProfile) {
      return res.status(400).json({
        success: false,
        message: "User profile already exists",
      })
    }

    const profile = new UserProfile({
      userId,
      name,
      email,
      bio,
    })

    await profile.save()

    res.status(201).json({
      success: true,
      message: "User profile created successfully",
      data: profile,
    })
  } catch (error) {
    console.error("Create user profile error:", error)
    res.status(500).json({
      success: false,
      message: "Error creating user profile",
      error: error.message,
    })
  }
}

const getUserProfile = async (req, res) => {
  try {
    const { userId } = req.params

    const profile = await UserProfile.findOne({ userId })
    if (!profile) {
      return res.status(404).json({
        success: false,
        message: "User profile not found",
      })
    }

    res.json({
      success: true,
      data: profile,
    })
  } catch (error) {
    console.error("Get user profile error:", error)
    res.status(500).json({
      success: false,
      message: "Error fetching user profile",
      error: error.message,
    })
  }
}

const updateUserProfile = async (req, res) => {
  try {
    const { userId } = req.params
    const updates = req.body

    const profile = await UserProfile.findOneAndUpdate(
      { userId },
      { ...updates, updatedAt: new Date() },
      { new: true, runValidators: true },
    )

    if (!profile) {
      return res.status(404).json({
        success: false,
        message: "User profile not found",
      })
    }

    res.json({
      success: true,
      message: "Profile updated successfully",
      data: profile,
    })
  } catch (error) {
    console.error("Update user profile error:", error)
    res.status(500).json({
      success: false,
      message: "Error updating user profile",
      error: error.message,
    })
  }
}

// Dua Wall Post Controllers
const createDuaWallPost = async (req, res) => {
  try {
    const {
      content,
      mood,
      isAnonymous,
      authorId,
      authorName,
      authorAvatar,
      tags,
      type,
      imageUrls,
      videoUrls,
      location,
      replyToId,
      isThread,
      threadPostIds,
      poll,
      allowComments,
      allowSharing,
    } = req.body

    const post = new DuaWallPost({
      postId: uuidv4(),
      content,
      mood,
      isAnonymous,
      authorId: isAnonymous ? null : authorId,
      authorName: isAnonymous ? null : authorName,
      authorAvatar: isAnonymous ? null : authorAvatar,
      tags: tags || [],
      type: type || "text",
      imageUrls: imageUrls || [],
      videoUrls: videoUrls || [],
      location,
      replyToId,
      isThread: isThread || false,
      threadPostIds: threadPostIds || [],
      poll,
      allowComments: allowComments !== false,
      allowSharing: allowSharing !== false,
    })

    await post.save()

    // Update user's post count if not anonymous
    if (!isAnonymous && authorId) {
      await UserProfile.findOneAndUpdate({ userId: authorId }, { $inc: { postsCount: 1 } })
    }

    res.status(201).json({
      success: true,
      message: "Post created successfully",
      data: post,
    })
  } catch (error) {
    console.error("Create dua wall post error:", error)
    res.status(500).json({
      success: false,
      message: "Error creating post",
      error: error.message,
    })
  }
}

const getDuaWallPosts = async (req, res) => {
  try {
    const { page = 1, limit = 20, filter = "all", userId, trending = false, tags } = req.query

    const query = { isReported: false }
    let sort = { createdAt: -1 }

    // Apply filters
    if (filter === "following" && userId) {
      const following = await Follow.find({ followerId: userId }).select("followingId")
      const followingIds = following.map((f) => f.followingId)
      query.authorId = { $in: followingIds }
    } else if (filter === "anonymous") {
      query.isAnonymous = true
    } else if (filter === "verified") {
      query.isVerified = true
    }

    // Trending posts
    if (trending === "true") {
      sort = { trendingScore: -1, createdAt: -1 }
    }

    // Filter by tags
    if (tags) {
      const tagArray = Array.isArray(tags) ? tags : [tags]
      query.tags = { $in: tagArray }
    }

    const posts = await DuaWallPost.find(query)
      .sort(sort)
      .limit(limit * 1)
      .skip((page - 1) * limit)
      .lean()

    const totalPosts = await DuaWallPost.countDocuments(query)

    res.json({
      success: true,
      data: {
        posts,
        pagination: {
          currentPage: Number.parseInt(page),
          totalPages: Math.ceil(totalPosts / limit),
          totalPosts,
          hasNext: page * limit < totalPosts,
          hasPrev: page > 1,
        },
      },
    })
  } catch (error) {
    console.error("Get dua wall posts error:", error)
    res.status(500).json({
      success: false,
      message: "Error fetching posts",
      error: error.message,
    })
  }
}

const prayForPost = async (req, res) => {
  try {
    const { postId } = req.params
    const { userId } = req.body

    const post = await DuaWallPost.findOne({ postId })
    if (!post) {
      return res.status(404).json({
        success: false,
        message: "Post not found",
      })
    }

    // Check if user already prayed for this post
    if (post.likedBy.includes(userId)) {
      return res.status(400).json({
        success: false,
        message: "You have already prayed for this post",
      })
    }

    // Add prayer
    post.likedBy.push(userId)
    post.prayerCount += 1
    await post.save()

    // Update user's prayers given count
    await UserProfile.findOneAndUpdate({ userId }, { $inc: { totalPrayersGiven: 1 } })

    // Update post author's prayers received count (if not anonymous)
    if (!post.isAnonymous && post.authorId) {
      await UserProfile.findOneAndUpdate({ userId: post.authorId }, { $inc: { totalPrayersReceived: 1 } })
    }

    res.json({
      success: true,
      message: "Prayer sent successfully",
      data: {
        postId: post.postId,
        prayerCount: post.prayerCount,
      },
    })
  } catch (error) {
    console.error("Pray for post error:", error)
    res.status(500).json({
      success: false,
      message: "Error sending prayer",
      error: error.message,
    })
  }
}

const reportPost = async (req, res) => {
  try {
    const { postId } = req.params
    const { reason, reportedBy } = req.body

    const post = await DuaWallPost.findOne({ postId })
    if (!post) {
      return res.status(404).json({
        success: false,
        message: "Post not found",
      })
    }

    // Add report
    post.reportReasons.push({
      reason,
      reportedBy,
      reportedAt: new Date(),
    })
    post.reportCount += 1

    // Auto-hide post if it has too many reports
    if (post.reportCount >= 5) {
      post.isReported = true
    }

    await post.save()

    res.json({
      success: true,
      message: "Post reported successfully",
    })
  } catch (error) {
    console.error("Report post error:", error)
    res.status(500).json({
      success: false,
      message: "Error reporting post",
      error: error.message,
    })
  }
}

// Dhikr Chain Controllers
const createDhikrChain = async (req, res) => {
  try {
    const {
      title,
      dhikrText,
      arabicText,
      targetCount,
      startDate,
      endDate,
      purpose,
      createdBy,
      category,
      imageUrl,
      isDaily,
      priority,
      tags,
      isPublic,
      maxParticipants,
    } = req.body

    const chain = new DhikrChain({
      chainId: uuidv4(),
      title,
      dhikrText,
      arabicText,
      targetCount,
      startDate: new Date(startDate),
      endDate: new Date(endDate),
      purpose,
      createdBy,
      category: category || "community",
      imageUrl,
      isDaily: isDaily || false,
      priority: priority || 0,
      tags: tags || [],
      isPublic: isPublic !== false,
      maxParticipants: maxParticipants || 1000,
      milestones: generateMilestones(targetCount),
    })

    await chain.save()

    res.status(201).json({
      success: true,
      message: "Dhikr chain created successfully",
      data: chain,
    })
  } catch (error) {
    console.error("Create dhikr chain error:", error)
    res.status(500).json({
      success: false,
      message: "Error creating dhikr chain",
      error: error.message,
    })
  }
}

const getDhikrChains = async (req, res) => {
  try {
    const { page = 1, limit = 20, category, isActive = true, userId } = req.query

    const query = { isPublic: true }

    if (isActive !== "all") {
      query.isActive = isActive === "true"
    }

    if (category && category !== "all") {
      query.category = category
    }

    const chains = await DhikrChain.find(query)
      .sort({ priority: -1, createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit)
      .lean()

    // Add user participation info if userId provided
    if (userId) {
      for (const chain of chains) {
        const participant = chain.participants.find((p) => p.userId === userId)
        chain.userParticipation = participant || null
      }
    }

    const totalChains = await DhikrChain.countDocuments(query)

    res.json({
      success: true,
      data: {
        chains,
        pagination: {
          currentPage: Number.parseInt(page),
          totalPages: Math.ceil(totalChains / limit),
          totalChains,
          hasNext: page * limit < totalChains,
          hasPrev: page > 1,
        },
      },
    })
  } catch (error) {
    console.error("Get dhikr chains error:", error)
    res.status(500).json({
      success: false,
      message: "Error fetching dhikr chains",
      error: error.message,
    })
  }
}

const joinDhikrChain = async (req, res) => {
  try {
    const { chainId } = req.params
    const { userId } = req.body

    const chain = await DhikrChain.findOne({ chainId })
    if (!chain) {
      return res.status(404).json({
        success: false,
        message: "Dhikr chain not found",
      })
    }

    // Check if user already joined
    const existingParticipant = chain.participants.find((p) => p.userId === userId)
    if (existingParticipant) {
      return res.status(400).json({
        success: false,
        message: "You have already joined this chain",
      })
    }

    // Check if chain is full
    if (chain.participants.length >= chain.maxParticipants) {
      return res.status(400).json({
        success: false,
        message: "This chain is full",
      })
    }

    // Add participant
    chain.participants.push({
      userId,
      joinedAt: new Date(),
      contribution: 0,
    })

    await chain.save()

    // Update user's chains joined count
    await UserProfile.findOneAndUpdate({ userId }, { $inc: { dhikrChainsJoined: 1 } })

    res.json({
      success: true,
      message: "Successfully joined dhikr chain",
      data: chain,
    })
  } catch (error) {
    console.error("Join dhikr chain error:", error)
    res.status(500).json({
      success: false,
      message: "Error joining dhikr chain",
      error: error.message,
    })
  }
}

const contributeToChain = async (req, res) => {
  try {
    const { chainId } = req.params
    const { userId, count } = req.body

    const chain = await DhikrChain.findOne({ chainId })
    if (!chain) {
      return res.status(404).json({
        success: false,
        message: "Dhikr chain not found",
      })
    }

    if (!chain.isActive) {
      return res.status(400).json({
        success: false,
        message: "This chain is no longer active",
      })
    }

    // Find participant
    const participantIndex = chain.participants.findIndex((p) => p.userId === userId)
    if (participantIndex === -1) {
      return res.status(400).json({
        success: false,
        message: "You must join the chain first",
      })
    }

    // Update contribution
    chain.participants[participantIndex].contribution += count
    chain.currentCount += count

    // Update daily progress
    const today = new Date().toISOString().split("T")[0]
    const currentDailyCount = chain.dailyProgress.get(today) || 0
    chain.dailyProgress.set(today, currentDailyCount + count)

    // Check for milestone achievements
    for (const milestone of chain.milestones) {
      if (!milestone.achieved && chain.currentCount >= milestone.count) {
        milestone.achieved = true
        milestone.achievedAt = new Date()
      }
    }

    await chain.save()

    res.json({
      success: true,
      message: "Contribution added successfully",
      data: {
        chainId: chain.chainId,
        currentCount: chain.currentCount,
        userContribution: chain.participants[participantIndex].contribution,
        progressPercentage: (chain.currentCount / chain.targetCount) * 100,
      },
    })
  } catch (error) {
    console.error("Contribute to chain error:", error)
    res.status(500).json({
      success: false,
      message: "Error adding contribution",
      error: error.message,
    })
  }
}

// Comment Controllers
const createComment = async (req, res) => {
  try {
    const { postId, content, authorId, authorName, authorAvatar, isAnonymous, replyToId } = req.body

    const comment = new Comment({
      commentId: uuidv4(),
      postId,
      content,
      authorId: isAnonymous ? null : authorId,
      authorName: isAnonymous ? null : authorName,
      authorAvatar: isAnonymous ? null : authorAvatar,
      isAnonymous,
      replyToId,
    })

    await comment.save()

    // Update post comment count
    await DuaWallPost.findOneAndUpdate({ postId }, { $inc: { commentCount: 1 } })

    res.status(201).json({
      success: true,
      message: "Comment created successfully",
      data: comment,
    })
  } catch (error) {
    console.error("Create comment error:", error)
    res.status(500).json({
      success: false,
      message: "Error creating comment",
      error: error.message,
    })
  }
}

const getComments = async (req, res) => {
  try {
    const { postId } = req.params
    const { page = 1, limit = 20 } = req.query

    const comments = await Comment.find({ postId, replyToId: null })
      .sort({ createdAt: -1 })
      .limit(limit * 1)
      .skip((page - 1) * limit)
      .lean()

    // Get replies for each comment
    for (const comment of comments) {
      const replies = await Comment.find({ replyToId: comment.commentId }).sort({ createdAt: 1 }).lean()
      comment.replies = replies
    }

    const totalComments = await Comment.countDocuments({ postId, replyToId: null })

    res.json({
      success: true,
      data: {
        comments,
        pagination: {
          currentPage: Number.parseInt(page),
          totalPages: Math.ceil(totalComments / limit),
          totalComments,
          hasNext: page * limit < totalComments,
          hasPrev: page > 1,
        },
      },
    })
  } catch (error) {
    console.error("Get comments error:", error)
    res.status(500).json({
      success: false,
      message: "Error fetching comments",
      error: error.message,
    })
  }
}

// Follow Controllers
const followUser = async (req, res) => {
  try {
    const { userId } = req.params
    const { followerId } = req.body

    if (userId === followerId) {
      return res.status(400).json({
        success: false,
        message: "You cannot follow yourself",
      })
    }

    // Check if already following
    const existingFollow = await Follow.findOne({
      followerId,
      followingId: userId,
    })

    if (existingFollow) {
      return res.status(400).json({
        success: false,
        message: "You are already following this user",
      })
    }

    // Create follow relationship
    const follow = new Follow({
      followerId,
      followingId: userId,
    })

    await follow.save()

    // Update follower and following counts
    await UserProfile.findOneAndUpdate({ userId: followerId }, { $inc: { followingCount: 1 } })

    await UserProfile.findOneAndUpdate({ userId }, { $inc: { followersCount: 1 } })

    res.json({
      success: true,
      message: "Successfully followed user",
    })
  } catch (error) {
    console.error("Follow user error:", error)
    res.status(500).json({
      success: false,
      message: "Error following user",
      error: error.message,
    })
  }
}

const unfollowUser = async (req, res) => {
  try {
    const { userId } = req.params
    const { followerId } = req.body

    const follow = await Follow.findOneAndDelete({
      followerId,
      followingId: userId,
    })

    if (!follow) {
      return res.status(404).json({
        success: false,
        message: "Follow relationship not found",
      })
    }

    // Update follower and following counts
    await UserProfile.findOneAndUpdate({ userId: followerId }, { $inc: { followingCount: -1 } })

    await UserProfile.findOneAndUpdate({ userId }, { $inc: { followersCount: -1 } })

    res.json({
      success: true,
      message: "Successfully unfollowed user",
    })
  } catch (error) {
    console.error("Unfollow user error:", error)
    res.status(500).json({
      success: false,
      message: "Error unfollowing user",
      error: error.message,
    })
  }
}

// Community Statistics
const getCommunityStats = async (req, res) => {
  try {
    const totalPosts = await DuaWallPost.countDocuments({ isReported: false })
    const totalChains = await DhikrChain.countDocuments({ isActive: true })
    const totalUsers = await UserProfile.countDocuments()
    const totalPrayers = await DuaWallPost.aggregate([{ $group: { _id: null, total: { $sum: "$prayerCount" } } }])

    const activeChains = await DhikrChain.find({ isActive: true }).sort({ currentCount: -1 }).limit(5).lean()

    const trendingPosts = await DuaWallPost.find({ isReported: false }).sort({ trendingScore: -1 }).limit(10).lean()

    res.json({
      success: true,
      data: {
        overview: {
          totalPosts,
          totalChains,
          totalUsers,
          totalPrayers: totalPrayers[0]?.total || 0,
        },
        activeChains,
        trendingPosts,
      },
    })
  } catch (error) {
    console.error("Get community stats error:", error)
    res.status(500).json({
      success: false,
      message: "Error fetching community statistics",
      error: error.message,
    })
  }
}

// Helper function to generate milestones
function generateMilestones(targetCount) {
  const milestones = []
  const percentages = [10, 25, 50, 75, 90, 100]

  for (const percentage of percentages) {
    const count = Math.floor((targetCount * percentage) / 100)
    milestones.push({
      count,
      title: `${percentage}% Complete`,
      description: `Reached ${count} dhikr recitations`,
      achieved: false,
    })
  }

  return milestones
}

module.exports = {
  // User Profile
  createUserProfile,
  getUserProfile,
  updateUserProfile,

  // Dua Wall Posts
  createDuaWallPost,
  getDuaWallPosts,
  prayForPost,
  reportPost,

  // Dhikr Chains
  createDhikrChain,
  getDhikrChains,
  joinDhikrChain,
  contributeToChain,

  // Comments
  createComment,
  getComments,

  // Follow System
  followUser,
  unfollowUser,

  // Statistics
  getCommunityStats,
}
