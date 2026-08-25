function errorHandler(err, req, res, next) {
  const status = err.status || err.statusCode || 500;
  console.error(`${req.method} ${req.originalUrl} failed with ${status}:`, err);

  if (res.headersSent) return next(err);

  const body = status >= 500 ? { message: "Internal server error" } : { message: err.message };
  if (err.details !== undefined) body.details = err.details;
  return res.status(status).json(body);
}

module.exports = errorHandler;
