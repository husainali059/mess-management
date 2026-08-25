require("dotenv").config();
const express = require("express");
const cors = require("cors");
const helmet = require("helmet");
const morgan = require("morgan");
const authRoutes = require("./routes/auth");
const studentRoutes = require("./routes/student");
const staffRoutes = require("./routes/staff");
const adminRoutes = require("./routes/admin");
const errorHandler = require("./middleware/errorHandler");
const { runCronJobs } = require("./cron/jobs");
const { ensureUpcomingSessions } = require("./services/session");

const requiredEnv = ["DATABASE_URL", "JWT_STUDENT_SECRET", "JWT_STAFF_SECRET", "JWT_ADMIN_SECRET", "QR_SECRET_KEY"];
const missingEnv = requiredEnv.filter((name) => !process.env[name]);
if (missingEnv.length) {
  console.error(`Missing required environment variables: ${missingEnv.join(", ")}`);
  process.exit(1);
}

const allowedOrigins = (process.env.CORS_ORIGINS || "")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

const app = express();
app.use(cors(allowedOrigins.length ? { origin: allowedOrigins } : {}));
app.use(helmet());
app.use(morgan("dev"));
app.use(express.json({ limit: "2mb" }));

app.get("/", (req, res) => {
  res.json({
    message: "Mess Management Backend API is running",
    status: "healthy",
    timestamp: new Date().toISOString()
  });
});

app.get("/health", async (req, res) => {
  try {
    const prisma = require("./prisma/client");
    await prisma.$queryRaw`SELECT 1`;
    res.json({ ok: true, database: "connected" });
  } catch (err) {
    console.error(err);
    res.status(500).json({ ok: false, database: "disconnected" });
  }
});

app.use("/auth", authRoutes);
app.use("/student", studentRoutes);
app.use("/staff", staffRoutes);
app.use("/admin", adminRoutes);

// 404 handler
app.use((req, res) => {
  res.status(404).json({
    message: `Route ${req.method} ${req.originalUrl} not found`,
    error: "Not Found"
  });
});

app.use(errorHandler);

const port = process.env.PORT || 4000;
app.listen(port, async () => {
  await ensureUpcomingSessions();
  runCronJobs();
  console.log(`Backend running at http://localhost:${port}`);
});
