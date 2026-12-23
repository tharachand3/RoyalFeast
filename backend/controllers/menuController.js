const Menu = require("../models/menu");
const FoodItem = require("../models/foodItem");
const Restaurant = require("../models/restaurant");
const ErrorHandler = require("../utils/errorHandler");
const catchAsync = require("../middlewares/catchAsyncErrors");

// GET /api/v1/eats/stores/:storeId/menus
exports.getMenu = catchAsync(async (req, res) => {
  const menus = await Menu.find({ restaurant: req.params.storeId }).populate("menu.items");
  res.status(200).json({ success: true, data: { menu: menus.flatMap((item) => item.menu) } });
});

// POST /api/v1/eats/stores/:storeId/menus
exports.addCategory = catchAsync(async (req, res) => {
  const category = String(req.body.category || "").trim();
  if (!category) throw new ErrorHandler("Please enter a category name", 400);
  if (!(await Restaurant.exists({ _id: req.params.storeId }))) {
    throw new ErrorHandler("No restaurant found with this id", 404);
  }

  const menu =
    (await Menu.findOne({ restaurant: req.params.storeId })) ||
    new Menu({ restaurant: req.params.storeId });
  if (menu.menu.some((part) => part.category.toLowerCase() === category.toLowerCase())) {
    throw new ErrorHandler(`"${category}" is already on the menu`, 409);
  }
  menu.menu.push({ category, items: [] });
  await menu.save();
  res.status(201).json({ success: true, data: menu.menu.at(-1) });
});

// DELETE /api/v1/eats/stores/:storeId/menus/:categoryId - removes its dishes too
exports.deleteCategory = catchAsync(async (req, res) => {
  const menu = await Menu.findOne({ restaurant: req.params.storeId, "menu._id": req.params.categoryId });
  if (!menu) throw new ErrorHandler("No category found with this id", 404);
  const category = menu.menu.id(req.params.categoryId);
  await FoodItem.deleteMany({ _id: { $in: category.items } });
  category.deleteOne();
  await menu.save();
  res.status(204).end();
});

// POST /api/v1/eats/stores/:storeId/menus/:categoryId/items
exports.addDish = catchAsync(async (req, res) => {
  const menu = await Menu.findOne({ restaurant: req.params.storeId, "menu._id": req.params.categoryId });
  if (!menu) throw new ErrorHandler("No category found with this id", 404);

  const { name, price, description, stock, isVeg, imageUrl, aiTags, aiAllergens } = req.body;
  const dish = await FoodItem.create({
    name,
    price,
    description,
    stock,
    isVeg,
    aiTags,
    aiAllergens,
    images: [{ url: imageUrl || "/dishes/meals.svg" }],
    restaurant: req.params.storeId,
  });
  menu.menu.id(req.params.categoryId).items.push(dish._id);
  await menu.save();
  res.status(201).json({ success: true, data: dish });
});
