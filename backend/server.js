// Runs the API on your own computer. On Vercel, api/index.js is used instead.
const app = require("./app");
const { checkSecret } = require("./config/env");
const connectDatabase = require("./config/database");
const seedDemoData = require("./data/seed");

const port = process.env.PORT || 8080;

const start = async () => {
  checkSecret();
  await connectDatabase();
  if (process.env.SEED_DEMO_DATA === "true") await seedDemoData();
  app.listen(port, () => console.log(`RoyalFeast API: http://localhost:${port}`));
};

start().catch((error) => {
  console.error("Could not start:", error.message);
  process.exit(1);
});
