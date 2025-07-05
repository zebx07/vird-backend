const mongoose = require("mongoose")

// User Profile Schema
const userProfileSchema = new mongoose.Schema(
  {
    userId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 100,
    },
    email: {
      type: String,
      sparse: true,
      lowercase: true,
      trim: true,
    },
    avatarUrl: {
      type: String,
      default: null,
    },
    bio: {
      type: String,
      maxlength: 500,
      trim: true,
    },
    isVerified: {
      type: Boolean,
      default: false,
    },
    followersCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    followingCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    postsCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalPrayersReceived: {
      type: Number,
      default: 0,
      min: 0,
    },
    totalPrayersGiven: {
      type: Number,
      default: 0,
      min: 0,
    },
    dhikrChainsJoined: {
      type: Number,
      default: 0,
      min: 0,
    },
    level: {
      type: Number,
      default: 1,
      min: 1,
    },
    experiencePoints: {
      type: Number,
      default: 0,
      min: 0,
    },
    preferences: {
      language: {
        type: String,
        default: "en",
      },
      notifications: {
        prayers: { type: Boolean, default: true },
        comments: { type: Boolean, default: true },
        follows: { type: Boolean, default: true },
        chains: { type: Boolean, default: true },
      },
      privacy: {
        showEmail: { type: Boolean, default: false },
        allowDirectMessages: { type: Boolean, default: true },
        showOnlineStatus: { type: Boolean, default: true },
      },
    },
    lastActiveAt: {
      type: Date,
      default: Date.now,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
    updatedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  },
)

// Poll Option Schema
const pollOptionSchema = new mongoose.Schema({
  id: {
    type: String,
    required: true,
  },
  text: {
    type: String,
    required: true,
    maxlength: 100,
  },
  votes: {
    type: Number,
    default: 0,
    min: 0,
  },
  voters: [
    {
      type: String,
    },
  ],
})

// Poll Schema
const pollSchema = new mongoose.Schema({
  question: {
    type: String,
    required: true,
    maxlength: 200,
  },
  options: [pollOptionSchema],
  endDate: {
    type: Date,
    required: true,
  },
  allowMultipleChoices: {
    type: Boolean,
    default: false,
  },
  totalVotes: {
    type: Number,
    default: 0,
    min: 0,
  },
})

// Dua Wall Post Schema
const duaWallPostSchema = new mongoose.Schema(
  {
    postId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    content: {
      type: String,
      required: true,
      maxlength: 2000,
      trim: true,
    },
    mood: {
      type: String,
      enum: ["peaceful", "grateful", "content", "hopeful", "blessed", "calm", "seeking", "reflective"],
      default: null,
    },
    prayerCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    commentCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    shareCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    viewCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    isAnonymous: {
      type: Boolean,
      default: false,
    },
    authorId: {
      type: String,
      required: function () {
        return !this.isAnonymous
      },
      index: true,
    },
    authorName: {
      type: String,
      required: function () {
        return !this.isAnonymous
      },
    },
    authorAvatar: {
      type: String,
      default: null,
    },
    tags: [
      {
        type: String,
        maxlength: 50,
      },
    ],
    type: {
      type: String,
      enum: ["text", "image", "video", "poll", "thread"],
      default: "text",
    },
    imageUrls: [
      {
        type: String,
      },
    ],
    videoUrls: [
      {
        type: String,
      },
    ],
    location: {
      type: String,
      maxlength: 100,
    },
    isVerified: {
      type: Boolean,
      default: false,
    },
    likedBy: [
      {
        type: String,
      },
    ],
    replyToId: {
      type: String,
      default: null,
      index: true,
    },
    isThread: {
      type: Boolean,
      default: false,
    },
    threadPostIds: [
      {
        type: String,
      },
    ],
    poll: pollSchema,
    allowComments: {
      type: Boolean,
      default: true,
    },
    allowSharing: {
      type: Boolean,
      default: true,
    },
    isPinned: {
      type: Boolean,
      default: false,
    },
    isReported: {
      type: Boolean,
      default: false,
    },
    reportCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    reportReasons: [
      {
        reason: String,
        reportedBy: String,
        reportedAt: { type: Date, default: Date.now },
      },
    ],
    trendingScore: {
      type: Number,
      default: 0,
    },
    createdAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
    updatedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  },
)

// Dhikr Chain Schema
const dhikrChainSchema = new mongoose.Schema(
  {
    chainId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      maxlength: 200,
      trim: true,
    },
    dhikrText: {
      type: String,
      required: true,
      maxlength: 500,
      trim: true,
    },
    arabicText: {
      type: String,
      required: true,
      maxlength: 500,
      trim: true,
    },
    targetCount: {
      type: Number,
      required: true,
      min: 1,
    },
    currentCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    startDate: {
      type: Date,
      required: true,
    },
    endDate: {
      type: Date,
      required: true,
    },
    purpose: {
      type: String,
      required: true,
      maxlength: 1000,
      trim: true,
    },
    createdBy: {
      type: String,
      required: true,
      index: true,
    },
    participants: [
      {
        userId: String,
        joinedAt: { type: Date, default: Date.now },
        contribution: { type: Number, default: 0 },
      },
    ],
    isActive: {
      type: Boolean,
      default: true,
    },
    category: {
      type: String,
      enum: ["community", "healing", "guidance", "charity", "prayer_request"],
      default: "community",
    },
    imageUrl: {
      type: String,
      default: null,
    },
    dailyProgress: {
      type: Map,
      of: Number,
      default: new Map(),
    },
    isDaily: {
      type: Boolean,
      default: false,
    },
    priority: {
      type: Number,
      default: 0,
      min: 0,
      max: 10,
    },
    tags: [
      {
        type: String,
        maxlength: 50,
      },
    ],
    isPublic: {
      type: Boolean,
      default: true,
    },
    maxParticipants: {
      type: Number,
      default: 1000,
      min: 1,
    },
    milestones: [
      {
        count: Number,
        title: String,
        description: String,
        achieved: { type: Boolean, default: false },
        achievedAt: Date,
      },
    ],
    isCompleted: {
      type: Boolean,
      default: false,
    },
    completedAt: {
      type: Date,
      default: null,
    },
    createdAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
    updatedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  },
)

// Comment Schema
const commentSchema = new mongoose.Schema(
  {
    commentId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    postId: {
      type: String,
      required: true,
      index: true,
    },
    content: {
      type: String,
      required: true,
      maxlength: 1000,
      trim: true,
    },
    authorId: {
      type: String,
      required: function () {
        return !this.isAnonymous
      },
      index: true,
    },
    authorName: {
      type: String,
      required: function () {
        return !this.isAnonymous
      },
    },
    authorAvatar: {
      type: String,
      default: null,
    },
    isAnonymous: {
      type: Boolean,
      default: false,
    },
    likeCount: {
      type: Number,
      default: 0,
      min: 0,
    },
    likedBy: [
      {
        type: String,
      },
    ],
    replyToId: {
      type: String,
      default: null,
      index: true,
    },
    replies: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Comment",
      },
    ],
    isReported: {
      type: Boolean,
      default: false,
    },
    createdAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
    updatedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  },
)

// Follow Schema
const followSchema = new mongoose.Schema(
  {
    followerId: {
      type: String,
      required: true,
      index: true,
    },
    followingId: {
      type: String,
      required: true,
      index: true,
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  },
)

// Reflection Schema
const reflectionSchema = new mongoose.Schema(
  {
    reflectionId: {
      type: String,
      required: true,
      unique: true,
      index: true,
    },
    content: {
      type: String,
      required: true,
      maxlength: 5000,
      trim: true,
    },
    mood: {
      type: String,
      enum: ["peaceful", "grateful", "content", "hopeful", "blessed", "calm", "seeking", "reflective"],
      default: null,
    },
    isAnonymous: {
      type: Boolean,
      default: false,
    },
    authorId: {
      type: String,
      required: function () {
        return !this.isAnonymous
      },
      index: true,
    },
    sessionId: {
      type: String,
      default: null,
    },
    tags: [
      {
        type: String,
        maxlength: 50,
      },
    ],
    isShared: {
      type: Boolean,
      default: false,
    },
    createdAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
    updatedAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  },
)

// Indexes for better performance
userProfileSchema.index({ userId: 1 })
userProfileSchema.index({ lastActiveAt: -1 })
userProfileSchema.index({ createdAt: -1 })

duaWallPostSchema.index({ createdAt: -1 })
duaWallPostSchema.index({ authorId: 1, createdAt: -1 })
duaWallPostSchema.index({ trendingScore: -1, createdAt: -1 })
duaWallPostSchema.index({ tags: 1 })
duaWallPostSchema.index({ isReported: 1 })

dhikrChainSchema.index({ createdAt: -1 })
dhikrChainSchema.index({ category: 1, isActive: 1 })
dhikrChainSchema.index({ endDate: 1, isActive: 1 })
dhikrChainSchema.index({ isPublic: 1, isActive: 1 })

commentSchema.index({ postId: 1, createdAt: -1 })
commentSchema.index({ authorId: 1, createdAt: -1 })

followSchema.index({ followerId: 1, followingId: 1 }, { unique: true })
followSchema.index({ followingId: 1 })

reflectionSchema.index({ authorId: 1, createdAt: -1 })
reflectionSchema.index({ createdAt: -1 })

// Virtual fields
dhikrChainSchema.virtual("progressPercentage").get(function () {
  return this.targetCount > 0 ? (this.currentCount / this.targetCount) * 100 : 0
})

dhikrChainSchema.virtual("isExpired").get(function () {
  return new Date() > this.endDate
})

dhikrChainSchema.virtual("remainingCount").get(function () {
  return Math.max(0, this.targetCount - this.currentCount)
})

dhikrChainSchema.virtual("timeRemaining").get(function () {
  const now = new Date()
  return this.endDate > now ? this.endDate - now : 0
})

duaWallPostSchema.virtual("isLikedByUser").get(
  () =>
    function (userId) {
      return this.likedBy.includes(userId)
    },
)

// Pre-save middleware
userProfileSchema.pre("save", function (next) {
  this.updatedAt = new Date()
  next()
})

duaWallPostSchema.pre("save", function (next) {
  this.updatedAt = new Date()

  // Calculate trending score
  const ageInHours = (new Date() - this.createdAt) / (1000 * 60 * 60)
  const engagementScore = this.prayerCount * 3 + this.commentCount * 2 + this.shareCount
  this.trendingScore = engagementScore / Math.pow(ageInHours + 2, 1.5)

  next()
})

dhikrChainSchema.pre("save", function (next) {
  this.updatedAt = new Date()

  // Check if chain is completed
  if (this.currentCount >= this.targetCount && !this.isCompleted) {
    this.isCompleted = true
    this.completedAt = new Date()
  }

  // Check if chain is expired
  if (new Date() > this.endDate && this.isActive) {
    this.isActive = false
  }

  next()
})

// Create models
const UserProfile = mongoose.model("UserProfile", userProfileSchema)
const DuaWallPost = mongoose.model("DuaWallPost", duaWallPostSchema)
const DhikrChain = mongoose.model("DhikrChain", dhikrChainSchema)
const Comment = mongoose.model("Comment", commentSchema)
const Follow = mongoose.model("Follow", followSchema)
const Reflection = mongoose.model("Reflection", reflectionSchema)

module.exports = {
  UserProfile,
  DuaWallPost,
  DhikrChain,
  Comment,
  Follow,
  Reflection,
}
