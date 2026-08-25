function errorHandler(err, req, res, next) {
  console.error(err);
  if (res.headersSent) return next(err);
  const message = process.env.NODE_ENV === "production" ? "Internal server error" : err.message || "Internal server error";
  return res.status(500).json({ message });
}

module.exports = errorHandler;
