// Send unknown API paths through the same error response as controller failures.
const notFound = (req, _res, next) => {
  const error = new Error(`Route not found: ${req.method} ${req.originalUrl}`);
  error.statusCode = 404;
  next(error);
};

function errorHandler(err, _req, res, _next) {
  // Turn common Mongoose errors into useful client responses.
  let status = err.statusCode || 500;
  let message = err.message || "Internal server error";
  if (err.name === "ValidationError") {
    status = 400;
    message = Object.values(err.errors).map((error) => error.message).join(", ");
  }
  if (err.code === 11000) {
    status = 409;
    message = "An account or record with this value already exists.";
  }
  if (err.name === "CastError") {
    status = 400;
    message = "Invalid record identifier.";
  }
  if (process.env.NODE_ENV === "production" && status === 500) {
    // Keep internal error details in server logs, not in public responses.
    message = "Something went wrong. Please try again.";
  }
  if (status >= 500) console.error(err);
  res.status(status).json({ error: message });
}

module.exports = { notFound, errorHandler };
