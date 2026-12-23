const path = require("path");

// Tests set their own values, so they must never read the real keys.
if (process.env.NODE_ENV !== "test") {
  require("dotenv").config({ path: path.join(__dirname, "config.env") });
}

const has = (...names) => names.every((name) => Boolean(process.env[name]));

const isProduction = () =>
  (process.env.NODE_ENV || "").toLowerCase() === "production";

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

module.exports = { isProduction, frontendUrl, features };
