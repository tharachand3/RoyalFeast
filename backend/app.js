const { checkSecret, features, frontendUrl } = require("./config/env");
const express = require("express");
const cookieParser = require("cookie-parser");
const cors = require("cors");

const connectDatabase = require("./config/database");
const catchAsync = require("./middlewares/catchAsyncErrors");
const errorMiddleware = require("./middlewares/errors");
const ErrorHandler = require("./utils/errorHandler");
const { stripeWebhook } = require("./controllers/orderController");
const Restaurant = require("./models/restaurant");

const app = express();
app.disable("x-powered-by");
app.set("trust proxy", 1);

app.use(cors({ origin: frontendUrl(), credentials: true }));

app.get("/api/v1/features", (req, res) => {
  res.status(200).json({ success: true, features: features() });
});

// Every route below needs the login secret and the database.
app.use(
  catchAsync(async (req, res, next) => {
    checkSecret();
    await connectDatabase();
    next();
  }),
);

// Stripe signs the exact bytes it sends, so this route must run before the
// body is turned into JSON.
app.post("/api/v1/payments/webhook", express.raw({ type: "application/json" }), stripeWebhook);

app.use(cookieParser());
app.use(express.json({ limit: "1mb" }));

app.get(
  "/api/v1/health",
  catchAsync(async (req, res) => {
    const restaurants = await Restaurant.estimatedDocumentCount();
    res.status(200).json({ success: true, restaurants });
  }),
);

app.use("/api/v1/eats", require("./routes/foodItem"));
app.use("/api/v1/eats/stores", require("./routes/restaurant"));
app.use("/api/v1/eats/orders", require("./routes/order"));
app.use("/api/v1/eats/cart", require("./routes/cart"));
app.use("/api/v1/kitchen", require("./routes/kitchen"));
app.use("/api/v1/users", require("./routes/auth"));
app.use("/api/v1/ai", require("./routes/ai.routes"));

app.use((req, res, next) => {
  next(new ErrorHandler(`Route ${req.originalUrl} not found`, 404));
});
app.use(errorMiddleware);

module.exports = app;
