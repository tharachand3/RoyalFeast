const mongoose = require("mongoose");
const ErrorHandler = require("../utils/errorHandler");

// The hosting starts several short-lived copies of this server. Keeping the
// promise here means each copy connects once and every request reuses it.
let connecting = null;

const connectDatabase = async () => {
  const uri = process.env.DB_URI || process.env.MONGODB_URI;
  if (!uri) {
    throw new ErrorHandler("The database address (DB_URI) is not set on this server.", 503);
  }

  if (!connecting) {
    const namesADatabase = /^mongodb(\+srv)?:\/\/[^/]+\/[^?]+/.test(uri);
    connecting = mongoose.connect(uri, {
      dbName: namesADatabase ? undefined : "royalfeast",
      serverSelectionTimeoutMS: 8000,
      maxPoolSize: 5,
    });
  }

  try {
    await connecting;
  } catch (error) {
    connecting = null; // let the next request try again
    console.error("Database connection failed:", error.message);
    throw new ErrorHandler("The database is not reachable right now. Please try again in a minute.", 503);
  }
};

module.exports = connectDatabase;
