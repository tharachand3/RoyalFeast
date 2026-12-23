// Vercel runs this file for every address that starts with /api (see vercel.json).
// On your own computer, backend/server.js does the same job.
const app = require("../backend/app");
const connectDatabase = require("../backend/config/database");
const seedDemoData = require("../backend/data/seed");

const prepare = async () => {
  if (process.env.SEED_DEMO_DATA !== "true") return;
  await connectDatabase();
  await seedDemoData();
};

let prepared; // Vercel starts several copies of this file; each copy prepares once

module.exports = async (req, res) => {
  prepared ??= prepare();
  try {
    await prepared;
  } catch (error) {
    // Let the next request try again. The app below tells this visitor what is wrong.
    prepared = undefined;
    console.error("Could not prepare the sample data:", error.message);
  }
  app(req, res);
};

// Express reads the request itself. Stripe's signature check needs the exact bytes.
module.exports.config = { api: { bodyParser: false } };
