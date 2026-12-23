const rateLimit = require("express-rate-limit");

// Slows down password guessing and spam. Each server copy counts on its own.
const limitTo = (max, minutes) =>
  rateLimit({
    windowMs: minutes * 60 * 1000,
    limit: max,
    standardHeaders: true,
    legacyHeaders: false,
    skip: () => process.env.NODE_ENV === "test",
    message: { success: false, message: "Too many tries. Please wait a few minutes." },
  });

module.exports = limitTo;
