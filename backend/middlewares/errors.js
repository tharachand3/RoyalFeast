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
  if (err instanceof URIError) return new ErrorHandler("This address is not valid", 400);
  return err;
};

module.exports = (err, req, res, next) => {
  const error = toFriendly(err);
  // Only our own messages, and those about a broken request ("expose", set by
  // Express), are written for visitors. Stripe and other services also put a
  // status on their errors, but those talk about our keys and settings.
  const forVisitors = error instanceof ErrorHandler || error.expose === true;

  // The full error goes to the server log. The visitor gets a short message.
  if (!forVisitors) console.error(err);

  res.status(forVisitors ? error.statusCode : 500).json({
    success: false,
    message: forVisitors ? error.message : "Something went wrong on our side. Please try again.",
    ...(forVisitors && error.details),
  });
};
