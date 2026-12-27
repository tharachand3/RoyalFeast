const path = require("path");
const ErrorHandler = require("../utils/errorHandler");

// Tests set their own values, so they must never read the real keys.
if (process.env.NODE_ENV !== "test") {
  require("dotenv").config({ path: path.join(__dirname, "config.env") });
}

const has = (...names) => names.every((name) => Boolean(process.env[name]));

// Vercel always runs over https, also when nobody has set NODE_ENV there.
const isProduction = () =>
  Boolean(process.env.VERCEL) || (process.env.NODE_ENV || "").toLowerCase() === "production";

// A preview on Vercel runs code that is not finished yet, often with the same
// database address as the live site. It gets its own database there, so it can
// never change real orders.
const databaseName = (uri) => {
  if (process.env.VERCEL_ENV === "preview") return "royalfeast_preview";
  const namesADatabase = /^mongodb(\+srv)?:\/\/[^/]+\/[^?]+/.test(uri);
  return namesADatabase ? undefined : "royalfeast";
};

// Without the secret nobody can log in, but the menus would still look fine.
// It is better to say so at once than at the first login.
const checkSecret = () => {
  if (!process.env.JWT_SECRET) throw new ErrorHandler("The login secret (JWT_SECRET) is not set on this server.", 503);
};

const frontendUrl = () => {
  const vercel = process.env.VERCEL_PROJECT_PRODUCTION_URL;
  const url =
    process.env.FRONTEND_URL ||
    (vercel ? `https://${vercel}` : "http://localhost:5173");
  return url.replace(/\/+$/, "");
};

// What this server is able to do. The website asks for this list and hides
// the rest, so a missing key never shows up as a broken button.
const features = () => ({
  cardPayments: has("STRIPE_SECRET_KEY"),
  photoUpload: has("CLOUDINARY_CLOUD_NAME", "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET"),
  passwordReset: has("EMAIL_HOST", "EMAIL_USERNAME", "EMAIL_PASSWORD"),
  aiSummaries: has("GROQ_API_KEY"),
});

module.exports = { isProduction, databaseName, checkSecret, frontendUrl, features };
