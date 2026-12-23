const FoodItem = require("../models/foodItem");
const Menu = require("../models/menu");
const ErrorHandler = require("../utils/errorHandler");
const catchAsync = require("../middlewares/catchAsyncErrors");

const EDITABLE = ["name", "price", "description", "stock", "isVeg"];

exports.getFoodItem = catchAsync(async (req, res) => {
  const foodItem = await FoodItem.findById(req.params.foodId);
  if (!foodItem) throw new ErrorHandler("No dish found with this id", 404);
  res.status(200).json({ success: true, data: foodItem });
});

exports.updateFoodItem = catchAsync(async (req, res) => {
  const changes = Object.fromEntries(
    Object.entries(req.body).filter(([field]) => EDITABLE.includes(field)),
  );
  const foodItem = await FoodItem.findByIdAndUpdate(req.params.foodId, { $set: changes }, {
    new: true,
    runValidators: true,
  });
  if (!foodItem) throw new ErrorHandler("No dish found with this id", 404);
  res.status(200).json({ success: true, data: foodItem });
});

exports.deleteFoodItem = catchAsync(async (req, res) => {
  const foodItem = await FoodItem.findByIdAndDelete(req.params.foodId);
  if (!foodItem) throw new ErrorHandler("No dish found with this id", 404);
  await Menu.updateMany({ "menu.items": foodItem._id }, { $pull: { "menu.$[].items": foodItem._id } });
  res.status(204).end();
});
