const rateLimit = require("express-rate-limit");

const scanLimiter = rateLimit({
  windowMs: 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many scans, slow down" },
});

module.exports = { scanLimiter };
