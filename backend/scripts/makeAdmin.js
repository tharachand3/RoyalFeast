// Turns an existing account into an admin:  npm run make-admin -- you@example.com
require("../config/env");
const mongoose = require("mongoose");
const connectDatabase = require("../config/database");
const User = require("../models/user");

const email = (process.argv[2] || "").toLowerCase();

connectDatabase()
  .then(() => User.findOneAndUpdate({ email, isGuest: false }, { $set: { role: "admin" } }))
  .then((user) => console.log(user ? `${email} is now an admin` : `No account found for "${email}"`))
  .catch((error) => console.error(error.message))
  .finally(() => mongoose.disconnect());
