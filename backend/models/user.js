const mongoose = require("mongoose");
const validator = require("validator");
const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const crypto = require("crypto");

const notGuest = function () {
  return !this.isGuest;
};

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, "Please enter your name"],
      trim: true,
      maxlength: [30, "Name cannot exceed 30 characters"],
    },
    email: {
      type: String,
      required: [true, "Please enter your email"],
      unique: true,
      lowercase: true,
      validate: [validator.isEmail, "Please enter a valid email"],
    },
    password: {
      type: String,
      required: [notGuest, "Please choose a password"],
      minlength: [6, "The password needs at least 6 characters"],
      select: false,
    },
    passwordConfirm: {
      type: String,
      required: [notGuest, "Please type the password again"],
      validate: {
        validator: function (value) {
          return value === this.password;
        },
        message: "The two passwords are not the same",
      },
    },
    phoneNumber: {
      type: String,
      required: [notGuest, "Please enter your phone number"],
      match: [/^[0-9]{10}$/, "Please enter a 10-digit phone number"],
    },
    role: {
      type: String,
      enum: ["user", "restaurant-owner", "admin"],
      default: "user",
    },
    // The restaurant a "restaurant-owner" cooks for.
    restaurant: { type: mongoose.Schema.Types.ObjectId, ref: "Restaurant" },
    avatar: { public_id: String, url: String },

    // Guests try the site without signing up. MongoDB deletes the account by
    // itself when expiresAt has passed (a "TTL index").
    isGuest: { type: Boolean, default: false },
    expiresAt: { type: Date, expires: 0 },

    passwordChangedAt: Date,
    passwordResetToken: String,
    passwordResetExpires: Date,
  },
  { timestamps: true },
);

userSchema.pre("save", async function (next) {
  if (!this.password || !this.isModified("password")) return next();

  this.password = await bcrypt.hash(this.password, 12);
  this.passwordConfirm = undefined; // only needed for the check above
  // One second back, so the login made right after this still counts.
  if (!this.isNew) this.passwordChangedAt = new Date(Date.now() - 1000);
  next();
});

userSchema.methods.correctPassword = function (candidate) {
  return bcrypt.compare(candidate, this.password || "");
};

userSchema.methods.changedPasswordAfter = function (tokenTime) {
  return Boolean(this.passwordChangedAt) && tokenTime < Math.floor(this.passwordChangedAt / 1000);
};

userSchema.methods.getJWTToken = function (days) {
  return jwt.sign({ id: this._id }, process.env.JWT_SECRET, { expiresIn: `${days}d` });
};

// The email gets the real token. The database only keeps its hash, so a leaked
// database cannot be used to reset passwords.
userSchema.methods.createPasswordResetToken = function () {
  const token = crypto.randomBytes(32).toString("hex");
  this.passwordResetToken = crypto.createHash("sha256").update(token).digest("hex");
  this.passwordResetExpires = Date.now() + 10 * 60 * 1000;
  return token;
};

module.exports = mongoose.model("User", userSchema);
