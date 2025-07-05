const express = require("express")
const { body, param, query, validationResult } = require("express-validator")
const {
  createUserProfile,
  getUserProfile,
  updateUserProfile,
  createDuaWallPost,
  getDuaWallPosts,
  prayForPost,
  reportPost,
  createDhikrChain,
  getDhikrChains,
  joinDhikrChain,
  contributeToChain,
  createComment,
  getComments,
  followUser,
  unfollowUser,
  getCommunityStats,
} = require("../controllers/communityController")

const router = express.Router()

// Validation middleware
const handleValidationErrors = (req, res, next) => {
  const errors = validationResult(req)
  if (!errors.isEmpty()) {
    return res.status(400).json({
      success: false,
      message: "Validation errors",
      errors: errors.array(),
    })
  }
  next()
}

// User Profile Routes
router.post(
  "/profile",
  [
    body("userId").notEmpty().withMessage("User ID is required"),
    body("name").trim().isLength({ min: 1, max: 100 }).withMessage("Name must be 1-100 characters"),
    body("email").optional().isEmail().withMessage("Invalid email format"),
    body("bio").optional().isLength({ max: 500 }).withMessage("Bio must be less than 500 characters"),
  ],
  handleValidationErrors,
  createUserProfile,
)

router.get(
  "/profile/:userId",
  [param("userId").notEmpty().withMessage("User ID is required")],
  handleValidationErrors,
  getUserProfile,
)

router.put(
  "/profile/:userId",
  [
    param("userId").notEmpty().withMessage("User ID is required"),
    body("name").optional().trim().isLength({ min: 1, max: 100 }).withMessage("Name must be 1-100 characters"),
    body("email").optional().isEmail().withMessage("Invalid email format"),
    body("bio").optional().isLength({ max: 500 }).withMessage("Bio must be less than 500 characters"),
  ],
  handleValidationErrors,
  updateUserProfile,
)

// Dua Wall Post Routes
router.post(
  "/posts",
  [
    body("content").trim().isLength({ min: 1, max: 2000 }).withMessage("Content must be 1-2000 characters"),
    body("mood")
      .optional()
      .isIn(["peaceful", "grateful", "content", "hopeful", "blessed", "calm", "seeking", "reflective"])
      .withMessage("Invalid mood"),
    body("isAnonymous").optional().isBoolean().withMessage("isAnonymous must be boolean"),
    body("authorId").custom((value, { req }) => {
      if (!req.body.isAnonymous && !value) {
        throw new Error("Author ID is required for non-anonymous posts")
      }
      return true
    }),
    body("tags").optional().isArray().withMessage("Tags must be an array"),
    body("type").optional().isIn(["text", "image", "video", "poll", "thread"]).withMessage("Invalid post type"),
  ],
  handleValidationErrors,
  createDuaWallPost,
)

router.get(
  "/posts",
  [
    query("page").optional().isInt({ min: 1 }).withMessage("Page must be a positive integer"),
    query("limit").optional().isInt({ min: 1, max: 100 }).withMessage("Limit must be 1-100"),
    query("filter").optional().isIn(["all", "following", "anonymous", "verified"]).withMessage("Invalid filter"),
    query("trending").optional().isBoolean().withMessage("Trending must be boolean"),
  ],
  handleValidationErrors,
  getDuaWallPosts,
)

router.post(
  "/posts/:postId/pray",
  [
    param("postId").notEmpty().withMessage("Post ID is required"),
    body("userId").notEmpty().withMessage("User ID is required"),
  ],
  handleValidationErrors,
  prayForPost,
)

router.post(
  "/posts/:postId/report",
  [
    param("postId").notEmpty().withMessage("Post ID is required"),
    body("reason").trim().isLength({ min: 1, max: 200 }).withMessage("Reason must be 1-200 characters"),
    body("reportedBy").notEmpty().withMessage("Reporter ID is required"),
  ],
  handleValidationErrors,
  reportPost,
)

// Dhikr Chain Routes
router.post(
  "/chains",
  [
    body("title").trim().isLength({ min: 1, max: 200 }).withMessage("Title must be 1-200 characters"),
    body("dhikrText").trim().isLength({ min: 1, max: 500 }).withMessage("Dhikr text must be 1-500 characters"),
    body("arabicText").trim().isLength({ min: 1, max: 500 }).withMessage("Arabic text must be 1-500 characters"),
    body("targetCount").isInt({ min: 1 }).withMessage("Target count must be a positive integer"),
    body("startDate").isISO8601().withMessage("Invalid start date"),
    body("endDate").isISO8601().withMessage("Invalid end date"),
    body("purpose").trim().isLength({ min: 1, max: 1000 }).withMessage("Purpose must be 1-1000 characters"),
    body("createdBy").notEmpty().withMessage("Creator ID is required"),
    body("category")
      .optional()
      .isIn(["community", "healing", "guidance", "charity", "prayer_request"])
      .withMessage("Invalid category"),
  ],
  handleValidationErrors,
  createDhikrChain,
)

router.get(
  "/chains",
  [
    query("page").optional().isInt({ min: 1 }).withMessage("Page must be a positive integer"),
    query("limit").optional().isInt({ min: 1, max: 100 }).withMessage("Limit must be 1-100"),
    query("category")
      .optional()
      .isIn(["all", "community", "healing", "guidance", "charity", "prayer_request"])
      .withMessage("Invalid category"),
    query("isActive").optional().isIn(["true", "false", "all"]).withMessage("Invalid isActive value"),
  ],
  handleValidationErrors,
  getDhikrChains,
)

router.post(
  "/chains/:chainId/join",
  [
    param("chainId").notEmpty().withMessage("Chain ID is required"),
    body("userId").notEmpty().withMessage("User ID is required"),
  ],
  handleValidationErrors,
  joinDhikrChain,
)

router.post(
  "/chains/:chainId/contribute",
  [
    param("chainId").notEmpty().withMessage("Chain ID is required"),
    body("userId").notEmpty().withMessage("User ID is required"),
    body("count").isInt({ min: 1 }).withMessage("Count must be a positive integer"),
  ],
  handleValidationErrors,
  contributeToChain,
)

// Comment Routes
router.post(
  "/comments",
  [
    body("postId").notEmpty().withMessage("Post ID is required"),
    body("content").trim().isLength({ min: 1, max: 1000 }).withMessage("Content must be 1-1000 characters"),
    body("isAnonymous").optional().isBoolean().withMessage("isAnonymous must be boolean"),
    body("authorId").custom((value, { req }) => {
      if (!req.body.isAnonymous && !value) {
        throw new Error("Author ID is required for non-anonymous comments")
      }
      return true
    }),
  ],
  handleValidationErrors,
  createComment,
)

router.get(
  "/posts/:postId/comments",
  [
    param("postId").notEmpty().withMessage("Post ID is required"),
    query("page").optional().isInt({ min: 1 }).withMessage("Page must be a positive integer"),
    query("limit").optional().isInt({ min: 1, max: 100 }).withMessage("Limit must be 1-100"),
  ],
  handleValidationErrors,
  getComments,
)

// Follow Routes
router.post(
  "/users/:userId/follow",
  [
    param("userId").notEmpty().withMessage("User ID is required"),
    body("followerId").notEmpty().withMessage("Follower ID is required"),
  ],
  handleValidationErrors,
  followUser,
)

router.delete(
  "/users/:userId/follow",
  [
    param("userId").notEmpty().withMessage("User ID is required"),
    body("followerId").notEmpty().withMessage("Follower ID is required"),
  ],
  handleValidationErrors,
  unfollowUser,
)

// Statistics Route
router.get("/stats", getCommunityStats)

// Health check for community service
router.get("/health", (req, res) => {
  res.json({
    success: true,
    message: "Community service is healthy",
    timestamp: new Date().toISOString(),
  })
})

module.exports = router
