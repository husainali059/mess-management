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

const app = express();
app.use(cors());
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
    res.status(500).json({ ok: false, database: "disconnected", error: err.message });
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

process.on("unhandledRejection", (reason) => {
  console.error("Unhandled promise rejection:", reason);
});

process.on("uncaughtException", (err) => {
  console.error("Uncaught exception:", err);
  process.exit(1);
});

const port = process.env.PORT || 4000;
const server = app.listen(port, () => {
  console.log(`Backend running at http://localhost:${port}`);
});

server.on("error", (err) => {
  console.error(`Failed to listen on port ${port}:`, err);
  process.exit(1);
});

(async () => {
  try {
    await ensureUpcomingSessions();
  } catch (err) {
    console.error("Failed to create upcoming meal sessions on startup:", err);
  }
  runCronJobs();
})();
