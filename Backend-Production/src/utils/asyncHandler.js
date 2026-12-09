// Pass rejected async route handlers to Express instead of repeating try/catch blocks.
module.exports = (handler) => (req, res, next) =>
  Promise.resolve(handler(req, res, next)).catch(next);
