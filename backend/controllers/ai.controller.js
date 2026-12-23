const catchAsync = require("../middlewares/catchAsyncErrors");
const ErrorHandler = require("../utils/errorHandler");
const { generateDishDescription } = require("../services/ai.service");
const { features } = require("../config/env");

// POST /api/v1/ai/generate-food-ai - helps an admin to describe a new dish
exports.generateFoodAI = catchAsync(async (req, res) => {
  if (!features().aiSummaries) throw new ErrorHandler("The AI writer is not set up on this server", 503);

  const { name, category, price } = req.body;
  if (typeof name !== "string" || !name.trim()) throw new ErrorHandler("Enter the dish name first", 400);

  try {
    const data = await generateDishDescription({ name: name.trim(), category, price });
    res.status(200).json({ success: true, data });
  } catch (error) {
    console.error("AI writer failed:", error.message);
    throw new ErrorHandler("The AI writer did not answer. Please try again or write it yourself.", 502);
  }
});
