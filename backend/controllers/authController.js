const crypto = require("crypto");
const jwt = require("jsonwebtoken");
const User = require("../models/user");
const ErrorHandler = require("../utils/errorHandler");
const catchAsync = require("../middlewares/catchAsyncErrors");
const sendToken = require("../utils/sendToken");
const cloudinary = require("../config/cloudinary");
const { sendPasswordReset } = require("../utils/email");
const { features, frontendUrl } = require("../config/env");

const DAY = 24 * 60 * 60 * 1000;

// Only plain text is accepted. Without this, a request could send a database
// command such as {"$gt": ""} in place of an email.
const text = (value) => (typeof value === "string" ? value.trim() : "");

const uploadAvatar = async (image) => {
  if (!image || !features().photoUpload) return undefined;
  if (!/^data:image\/(png|jpeg|webp);base64,/.test(image)) {
    throw new ErrorHandler("Please choose a PNG, JPG or WebP photo", 400);
  }
  const result = await cloudinary.uploader.upload(image, { folder: "avatars", width: 300, crop: "scale" });
  return { public_id: result.public_id, url: result.secure_url };
};

exports.signup = catchAsync(async (req, res) => {
  const { password, passwordConfirm, avatar } = req.body;
  const user = new User({
    name: text(req.body.name),
    email: text(req.body.email),
    phoneNumber: text(req.body.phoneNumber),
    password,
    passwordConfirm,
  });
  await user.validate(); // before the photo is uploaded
  user.avatar = await uploadAvatar(avatar);
  await user.save();
  sendToken(user, 201, res);
});

exports.login = catchAsync(async (req, res) => {
  const email = text(req.body.email).toLowerCase();
  const password = text(req.body.password) && req.body.password;
  if (!email || !password) throw new ErrorHandler("Please enter your email and password", 400);

  const user = await User.findOne({ email }).select("+password");
  // The same answer for both cases, so nobody can test which emails exist.
  if (!user || !(await user.correctPassword(password))) {
    throw new ErrorHandler("Wrong email or password", 401);
  }
  sendToken(user, 200, res);
});

// POST /api/v1/users/guest - try the site without signing up.
// Every visitor gets a new private account that deletes itself after a day.
exports.guestLogin = catchAsync(async (req, res) => {
  // The website may ask for a guest before it knows who is here, for example on
  // a slow network. A login that is already there must not be replaced.
  const here = await personHere(req);
  if (here) return res.status(200).json({ success: true, data: { user: here } });

  const user = await User.create({
    name: `Guest ${crypto.randomInt(1000, 10000)}`,
    email: `guest-${crypto.randomUUID()}@royalfeast.example`,
    isGuest: true,
    expiresAt: new Date(Date.now() + DAY),
  });
  sendToken(user, 201, res);
});

// Finds the person behind the login cookie, or explains what is wrong with it.
const userFromCookie = async (req) => {
  const token = req.cookies.jwt;
  if (!token) throw new ErrorHandler("Please log in first", 401);

  const { id, iat } = jwt.verify(token, process.env.JWT_SECRET);
  const user = await User.findById(id);
  if (!user) throw new ErrorHandler("This account no longer exists. Please log in again.", 401);
  if (user.changedPasswordAfter(iat)) {
    throw new ErrorHandler("Your password was changed. Please log in again.", 401);
  }
  return user;
};

// The same, for places where "nobody" is a fine answer. It returns null then.
const personHere = (req) =>
  userFromCookie(req).catch((error) => {
    if (error.statusCode === 401 || error instanceof jwt.JsonWebTokenError) return null;
    throw error;
  });

// Put this before every route that needs a login.
exports.protect = catchAsync(async (req, res, next) => {
  req.user = await userFromCookie(req);
  next();
});

// GET /api/v1/users/session - "is anyone logged in?" The answer may be no.
exports.session = catchAsync(async (req, res) => {
  res.status(200).json({ success: true, user: await personHere(req) });
});

exports.getUserProfile = (req, res) => {
  res.status(200).json({ success: true, user: req.user });
};

// For steps that could lock the owner out. An open browser is not enough for them.
const checkPassword = async (user, password, message) => {
  if (!(await user.correctPassword(String(password || "")))) throw new ErrorHandler(message, 400);
};

exports.updatePassword = catchAsync(async (req, res) => {
  const { oldPassword, newPassword, newPasswordConfirm } = req.body;
  const user = await User.findById(req.user.id).select("+password");
  await checkPassword(user, oldPassword, "The old password is not correct");
  user.password = newPassword;
  user.passwordConfirm = newPasswordConfirm;
  await user.save();
  sendToken(user, 200, res); // this browser stays logged in, all others are out
});

exports.updateProfile = catchAsync(async (req, res) => {
  const { user } = req;
  if (user.isGuest) throw new ErrorHandler("Guests cannot change the profile. Sign up to keep one.", 403);

  const changes = { name: text(req.body.name), email: text(req.body.email).toLowerCase() };
  if (changes.email !== user.email) {
    const account = await User.findById(user._id).select("+password");
    await checkPassword(account, req.body.password, "Please enter your current password to change the email");
  }
  const avatar = await uploadAvatar(req.body.avatar);
  if (avatar) {
    if (user.avatar?.public_id && user.avatar.public_id !== "default") {
      await cloudinary.uploader.destroy(user.avatar.public_id);
    }
    changes.avatar = avatar;
  }
  const updated = await User.findByIdAndUpdate(user._id, { $set: changes }, { new: true, runValidators: true });
  res.status(200).json({ success: true, user: updated });
});

exports.forgotPassword = catchAsync(async (req, res) => {
  if (!features().passwordReset) {
    throw new ErrorHandler("Password reset by email is not set up on this server", 503);
  }
  const user = await User.findOne({ email: text(req.body.email).toLowerCase() });
  if (user) {
    const token = user.createPasswordResetToken();
    await user.save({ validateBeforeSave: false });
    await sendPasswordReset(user, `${frontendUrl()}/reset-password/${token}`);
  }
  // The same answer either way, so nobody can test which emails exist.
  res.status(200).json({
    success: true,
    message: "If this email has an account, a reset link is on its way.",
  });
});

exports.resetPassword = catchAsync(async (req, res) => {
  const user = await User.findOne({
    passwordResetToken: crypto.createHash("sha256").update(req.params.token).digest("hex"),
    passwordResetExpires: { $gt: Date.now() },
  });
  if (!user) throw new ErrorHandler("This link has expired. Please ask for a new one.", 400);

  user.password = req.body.password;
  user.passwordConfirm = req.body.passwordConfirm;
  user.passwordResetToken = undefined;
  user.passwordResetExpires = undefined;
  await user.save();
  sendToken(user, 200, res);
});

exports.logout = (req, res) => {
  res.clearCookie("jwt", sendToken.cookieOptions());
  res.status(200).json({ success: true, message: "Logged out" });
};
