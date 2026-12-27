const Restaurant = require("../models/restaurant");
const FoodItem = require("../models/foodItem");
const Menu = require("../models/menu");
const ErrorHandler = require("../utils/errorHandler");
const catchAsync = require("../middlewares/catchAsyncErrors");
const { analyzeReviewsWithAI } = require("../services/aiReviewAnalyzer");
const { features } = require("../config/env");

const SORT = { ratings: { ratings: -1 }, reviews: { numOfReviews: -1 } };

// So that "(" or "*" in the search box is a plain character, not a pattern.
const escapeRegex = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const findOrFail = async (id) => {
  const restaurant = await Restaurant.findById(id);
  if (!restaurant) throw new ErrorHandler("No restaurant found with this id", 404);
  return restaurant;
};

// GET /api/v1/eats/stores?keyword=dosa&sortBy=ratings
exports.getAllRestaurants = catchAsync(async (req, res) => {
  const keyword = String(req.query.keyword || "").trim().slice(0, 60);
  let filter = {};
  if (keyword) {
    const matches = { $regex: escapeRegex(keyword), $options: "i" };
    const servingIt = await FoodItem.distinct("restaurant", { name: matches });
    filter = { $or: [{ name: matches }, { address: matches }, { _id: { $in: servingIt } }] };
  }

  const restaurants = await Restaurant.find(filter)
    .select("-reviews")
    .sort(SORT[req.query.sortBy] || { createdAt: 1 })
    .lean();

  // A few dishes per restaurant, for the cards on the home page. After a search,
  // the dishes that match come first, so people see what they were looking for.
  const dishes = await FoodItem.find({ restaurant: { $in: restaurants.map((item) => item._id) } })
    .select("name price images isVeg restaurant")
    .lean();
  const isMatch = (dish) => dish.name.toLowerCase().includes(keyword.toLowerCase());
  if (keyword) dishes.sort((a, b) => isMatch(b) - isMatch(a));

  const byRestaurant = new Map();
  for (const dish of dishes) {
    const key = String(dish.restaurant);
    if (!byRestaurant.has(key)) byRestaurant.set(key, []);
    byRestaurant.get(key).push(dish);
  }

  res.status(200).json({
    success: true,
    count: restaurants.length,
    restaurants: restaurants.map((restaurant) => ({
      ...restaurant,
      dishes: (byRestaurant.get(String(restaurant._id)) || []).slice(0, 4),
    })),
  });
});

exports.getRestaurant = catchAsync(async (req, res) => {
  res.status(200).json({ success: true, data: await findOrFail(req.params.storeId) });
});

exports.createRestaurant = catchAsync(async (req, res) => {
  const { name, address, tagline, isVeg, coordinates, imageUrl } = req.body;
  const restaurant = await Restaurant.create({
    name,
    address,
    tagline,
    isVeg,
    location: { type: "Point", coordinates: coordinates || [79.1378, 10.787] },
    images: [{ url: imageUrl || "/dishes/meals.svg" }],
  });
  res.status(201).json({ success: true, data: restaurant });
});

exports.deleteRestaurant = catchAsync(async (req, res) => {
  const restaurant = await findOrFail(req.params.storeId);
  await FoodItem.deleteMany({ restaurant: restaurant._id });
  await Menu.deleteMany({ restaurant: restaurant._id });
  await restaurant.deleteOne();
  res.status(204).end();
});

// Asks the AI for a new summary. If that fails, the old summary stays: an error
// message must never be shown to visitors as if it were a review.
const refreshSummary = async (restaurant) => {
  if (!features().aiSummaries) return;
  try {
    const summary = await analyzeReviewsWithAI(restaurant.reviews);
    restaurant.reviewSentiment = summary.sentiment;
    restaurant.reviewSummaryBullets = summary.summaryBullets;
    restaurant.reviewTopMentions = summary.topMentions;
    await restaurant.save();
  } catch (error) {
    console.error("Review summary failed:", error.message);
  }
};

// POST /api/v1/eats/stores/:storeId/reviews
exports.addReview = catchAsync(async (req, res) => {
  // A guest account is gone after a day, but a review stays and counts.
  if (req.user.isGuest) throw new ErrorHandler("Please create an account to write a review", 403);

  const { rating, comment } = req.body;
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new ErrorHandler("Please give 1 to 5 stars", 400);
  }
  if (typeof comment !== "string" || !comment.trim()) {
    throw new ErrorHandler("Please write a few words", 400);
  }

  const restaurant = await findOrFail(req.params.storeId);
  // The name comes from the login. A second review replaces the first one.
  const review = { user: req.user._id, name: req.user.name, rating, Comment: comment.trim() };
  const mine = restaurant.reviews.find((item) => String(item.user) === req.user.id);
  if (mine) Object.assign(mine, review, { createdAt: new Date() });
  else restaurant.reviews.push(review);

  restaurant.numOfReviews = restaurant.reviews.length;
  const total = restaurant.reviews.reduce((sum, item) => sum + item.rating, 0);
  restaurant.ratings = Math.round((total / restaurant.reviews.length) * 10) / 10;
  await restaurant.save();

  await refreshSummary(restaurant);
  res.status(200).json({ success: true, data: restaurant });
});
