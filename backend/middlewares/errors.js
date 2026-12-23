const ErrorHandler = require("../utils/errorHandler");

// Turns known database and login errors into a message a person can act on.
const toFriendly = (err) => {
  if (err.name === "CastError") {
    return new ErrorHandler(`Not a valid ${err.path === "_id" ? "id" : err.path}`, 400);
  }
  if (err.name === "ValidationError") {
    const message = Object.values(err.errors).map((item) => item.message).join(". ");
    return new ErrorHandler(message, 400);
  }
  if (err.code === 11000) {
    const field = Object.keys(err.keyValue || {})[0] || "value";
    return new ErrorHandler(`This ${field} is already in use`, 409);
  }
  if (err.name === "JsonWebTokenError" || err.name === "TokenExpiredError") {
    return new ErrorHandler("Please log in again", 401);
  }
  return err;
};

module.exports = (err, req, res, next) => {
  const error = toFriendly(err);
  // Body-parser errors (broken JSON, too large) carry their own "status".
  const statusCode = error.statusCode || error.status || 500;
  const unexpected = statusCode >= 500 && !(error instanceof ErrorHandler);

  // The full error goes to the server log. The visitor gets a short message.
  if (unexpected) console.error(err);

  res.status(statusCode).json({
    success: false,
    message: unexpected ? "Something went wrong on our side. Please try again." : error.message,
    ...error.details,
  });
};
