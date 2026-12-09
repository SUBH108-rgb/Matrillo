// Keep role checks reusable so the same rule applies to every route in a group.
const AppError = require("../utils/AppError");

// Use after authentication on routes that only certain account types can access.
exports.allowRoles = (...roles) => (req, _res, next) => {
  if (roles.includes(req.user.role)) return next();
  next(new AppError("You do not have permission for this action.", 403));
};

