const { isProduction } = require("../config/env");

const cookieOptions = () => ({
  httpOnly: true, // JavaScript on the page cannot read it
  secure: isProduction(),
  sameSite: "lax", // other websites cannot send requests with it
});

// Logs a user in. The token travels only in the cookie, not in the JSON.
const sendToken = (user, statusCode, res) => {
  const days = Number(process.env.JWT_EXPIRES_TIME) || 30;
  res.cookie("jwt", user.getJWTToken(days), {
    ...cookieOptions(),
    maxAge: days * 24 * 60 * 60 * 1000,
  });

  user.password = undefined;
  res.status(statusCode).json({ success: true, data: { user } });
};

module.exports = sendToken;
module.exports.cookieOptions = cookieOptions;
