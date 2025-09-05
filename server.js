const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const helmet = require("helmet");
const rateLimit = require("express-rate-limit");
const compression = require("compression");
const morgan = require("morgan");
const { createClient } = require("redis");
require("dotenv").config();

const authRoutes = require("./routes/auth");
const chatRoutes = require("./routes/chat");
const notificationRoutes = require("./routes/notifications");
const communityRoutes = require("./routes/community");
const progressRoutes = require("./routes/progress"); // New progress routes
const quranRoutes = require("./routes/quranRoutes");
const { initializeCommunityScheduler } = require("./utils/communityScheduler");
const { initializeProgressTracking } = require("./utils/progressScheduler");

const app = express();

// Enhanced Redis caching setup
let redisClient;
(async () => {
  if (process.env.REDIS_URL) {
    redisClient = createClient({ url: process.env.REDIS_URL });
    redisClient.on("error", (err) => console.error("Redis Client Error", err));
    await redisClient.connect();
    console.log("🔴 Redis connected successfully");
  }
})();

// Enhanced logging with Winston
const winston = require("winston");
const logger = winston.createLogger({
  level: "info",
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
  ),
  transports: [
    new winston.transports.Console(),
    new winston.transports.File({ filename: "logs/error.log", level: "error" }),
    new winston.transports.File({ filename: "logs/combined.log" }),
  ],
});

// Request logging middleware
app.use((req, res, next) => {
  logger.info({
    method: req.method,
    url: req.originalUrl,
    ip: req.ip,
    userAgent: req.headers["user-agent"]
  });
  next();
});

// Enhanced security middleware
app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'", "cdn.jsdelivr.net"],
        styleSrc: ["'self'", "'unsafe-inline'", "fonts.googleapis.com"],
        imgSrc: ["'self'", "data:", "blob:"],
        fontSrc: ["'self'", "fonts.gstatic.com"],
        connectSrc: ["'self'", process.env.API_BASE_URL],
      },
    },
    crossOriginResourcePolicy: { policy: "cross-origin" },
  })
);

// Enhanced compression
app.use(compression({ level: 6, threshold: 100 * 1024 }));

// Rate limiting with Redis store
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 500,
  standardHeaders: true,
  legacyHeaders: false,
  store: redisClient ? new RedisStore({ client: redisClient }) : undefined,
  handler: (req, res) => {
    logger.warn(`Rate limit exceeded for IP: ${req.ip}`);
    res.status(429).json({
      success: false,
      message: "Too many requests. Please try again later.",
    });
  },
});
app.use(limiter);

// Enhanced CORS configuration
const corsOptions = {
  origin: (origin, callback) => {
    const allowedOrigins = process.env.ALLOWED_ORIGINS?.split(",") || [
      "http://localhost:3000",
      "http://localhost:5000",
    ];
    const originIsAllowed = !origin || allowedOrigins.includes(origin);

    if (originIsAllowed || process.env.NODE_ENV === "development") {
      callback(null, true);
    } else {
      logger.warn(`CORS blocked for origin: ${origin}`);
      callback(new Error("Not allowed by CORS"));
    }
  },
  credentials: true,
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: [
    "Content-Type",
    "Authorization",
    "X-Requested-With",
    "X-Forwarded-For",
    "X-Access-Token",
  ],
};
app.use(cors(corsOptions));

// Enhanced body parsing
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true, limit: "10mb" }));

// Database connection with enhanced retry logic
const connectDB = async () => {
  const maxRetries = 5;
  let retryCount = 0;

  while (retryCount < maxRetries) {
    try {
      const conn = await mongoose.connect(process.env.MONGODB_URI, {
        useNewUrlParser: true,
        useUnifiedTopology: true,
        maxPoolSize: 50,
        minPoolSize: 10,
        serverSelectionTimeoutMS: 5000,
        socketTimeoutMS: 45000,
        retryWrites: true,
        retryReads: true,
      });

      logger.info(`🍃 MongoDB Connected: ${conn.connection.host}`);

      // Initialize background services
      initializeCommunityScheduler();
      initializeProgressTracking(); // Initialize progress tracking scheduler

      return conn;
    } catch (error) {
      retryCount++;
      logger.error(
        `MongoDB connection attempt ${retryCount} failed: ${error.message}`
      );

      if (retryCount < maxRetries) {
        await new Promise((resolve) => setTimeout(resolve, 5000 * retryCount));
      } else {
        throw new Error(
          `Failed to connect to MongoDB after ${maxRetries} attempts`
        );
      }
    }
  }
};

// Database connection events
mongoose.connection.on("connected", () => {
  logger.info("MongoDB connection established");
});

mongoose.connection.on("error", (err) => {
  logger.error(`MongoDB connection error: ${err.message}`);
});

mongoose.connection.on("disconnected", () => {
  logger.warn("MongoDB disconnected. Attempting to reconnect...");
  connectDB().catch((err) => logger.error(`Reconnection failed: ${err.message}`));
});

// Enhanced health check endpoint
app.get("/health", async (req, res) => {
  const healthStatus = {
    success: true,
    status: "OK",
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: process.env.NODE_ENV || "development",
    database: mongoose.connection.readyState === 1 ? "connected" : "disconnected",
    redis: redisClient?.isReady ? "connected" : "disconnected",
    version: "2.1.0",
    system: {
      memory: process.memoryUsage(),
      cpu: process.cpuUsage(),
      platform: process.platform,
    },
  };

  // Add detailed database stats in production
  if (process.env.NODE_ENV === "production") {
    try {
      const dbStats = await mongoose.connection.db.stats();
      healthStatus.databaseStats = {
        collections: dbStats.collections,
        objects: dbStats.objects,
        storageSize: dbStats.storageSize,
      };
    } catch (err) {
      healthStatus.databaseStats = { error: err.message };
    }
  }

  res.json(healthStatus);
});

// API Routes
app.use("/api/auth", authRoutes);
app.use("/api/chat", chatRoutes);
app.use("/api/vird", chatRoutes); // Flutter compatibility
app.use("/api/notifications", notificationRoutes);
app.use("/api/community", communityRoutes);
app.use("/api/progress", progressRoutes); // New progress tracking routes
app.use("/api/quran", quranRoutes);

// Enhanced root endpoint
app.get("/", (req, res) => {
  res.json({
    success: true,
    message: "Vird Community Backend API",
    version: "2.1.0",
    endpoints: {
      health: "/health",
      auth: "/api/auth",
      chat: "/api/chat",
      vird: "/api/vird",
      notifications: "/api/notifications",
      community: "/api/community",
      progress: "/api/progress",
      quran: "/api/quran",
    },
    documentation: process.env.API_DOCS_URL || "https://docs.vird.app",
  });
});

// Enhanced error handling middleware
app.use((err, req, res, next) => {
  logger.error({
    error: err.message,
    stack: err.stack,
    url: req.originalUrl,
    method: req.method,
    ip: req.ip,
  });

  const response = {
    success: false,
    message: err.message || "Internal server error",
    code: err.code || "SERVER_ERROR",
    ...(process.env.NODE_ENV === "development" && {
      stack: err.stack,
      details: err,
    }),
  };

  // Specific error handling
  if (err.name === "ValidationError") {
    response.message = "Validation failed";
    response.errors = Object.values(err.errors).map((e) => ({
      field: e.path,
      message: e.message,
    }));
    return res.status(400).json(response);
  }

  if (err.name === "CastError") {
    response.message = "Invalid ID format";
    response.code = "INVALID_ID";
    return res.status(400).json(response);
  }

  if (err.code === 11000) {
    const field = Object.keys(err.keyPattern)[0];
    response.message = `Duplicate ${field} value`;
    response.code = "DUPLICATE_KEY";
    response.field = field;
    return res.status(409).json(response);
  }

  if (err.name === "JsonWebTokenError") {
    response.message = "Invalid authentication token";
    response.code = "INVALID_TOKEN";
    return res.status(401).json(response);
  }

  if (err.name === "TokenExpiredError") {
    response.message = "Authentication token expired";
    response.code = "TOKEN_EXPIRED";
    return res.status(401).json(response);
  }

  res.status(err.status || 500).json(response);
});

// Enhanced 404 handler
app.use("*", (req, res) => {
  logger.warn(`404 Not Found: ${req.originalUrl}`);
  res.status(404).json({
    success: false,
    message: `Route ${req.originalUrl} not found`,
    availableRoutes: [
      "/health",
      "/api/auth",
      "/api/chat",
      "/api/vird",
      "/api/notifications",
      "/api/community",
      "/api/progress",
      "/api/quran",
    ],
    documentation: process.env.API_DOCS_URL || "https://docs.vird.app",
  });
});

const startServer = async () => {
  try {
    // 1️⃣ Connect to MongoDB first
    await connectDB();

    // 2️⃣ Start server only if DB connected
    const PORT = process.env.PORT || 5000;
    const server = app.listen(PORT, "0.0.0.0", () => {
      logger.info(`🚀 Server running on port ${PORT}`);
      logger.info(`🌍 Environment: ${process.env.NODE_ENV || "development"}`);
      logger.info(`📊 Monitoring: ${process.env.MONITORING_URL || "Not configured"}`);
    });

    // 3️⃣ Keep your graceful shutdown code
    const gracefulShutdown = async (signal) => {
      logger.info(`\n${signal} received, shutting down gracefully...`);

      try {
        await new Promise((resolve) => server.close(resolve));
        logger.info("HTTP server closed");

        await mongoose.connection.close(false);
        logger.info("MongoDB connection closed");

        if (redisClient) {
          await redisClient.quit();
          logger.info("Redis connection closed");
        }

        logger.info("Graceful shutdown complete");
        process.exit(0);
      } catch (err) {
        logger.error("Error during shutdown:", err);
        process.exit(1);
      }
    };

    process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
    process.on("SIGINT", () => gracefulShutdown("SIGINT"));
    process.on("uncaughtException", (err) => {
      logger.error("Uncaught Exception:", err);
      gracefulShutdown("UNCAUGHT_EXCEPTION");
    });
    process.on("unhandledRejection", (reason, promise) => {
      logger.error("Unhandled Rejection at:", promise, "reason:", reason);
      gracefulShutdown("UNHANDLED_REJECTION");
    });

  } catch (err) {
    logger.error(`❌ Failed to start server: ${err.message}`);
    process.exit(1);
  }
};

startServer();


// Enhanced graceful shutdown
const gracefulShutdown = async (signal) => {
  logger.info(`\n${signal} received, shutting down gracefully...`);

  try {
    // Close HTTP server
    await new Promise((resolve) => server.close(resolve));
    logger.info("HTTP server closed");

    // Close database connections
    await mongoose.connection.close(false);
    logger.info("MongoDB connection closed");

    // Close Redis connection if exists
    if (redisClient) {
      await redisClient.quit();
      logger.info("Redis connection closed");
    }

    logger.info("Graceful shutdown complete");
    process.exit(0);
  } catch (err) {
    logger.error("Error during shutdown:", err);
    process.exit(1);
  }
};

// Process event handlers
process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
process.on("SIGINT", () => gracefulShutdown("SIGINT"));
process.on("uncaughtException", (err) => {
  logger.error("Uncaught Exception:", err);
  gracefulShutdown("UNCAUGHT_EXCEPTION");
});
process.on("unhandledRejection", (reason, promise) => {
  logger.error("Unhandled Rejection at:", promise, "reason:", reason);
  gracefulShutdown("UNHANDLED_REJECTION");
});

module.exports = app;
