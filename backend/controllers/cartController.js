const Cart = require("../models/cartModel");
const FoodItem = require("../models/foodItem");
const ErrorHandler = require("../utils/errorHandler");
const catchAsync = require("../middlewares/catchAsyncErrors");

const EMPTY = { items: [], restaurant: null };
const MAX_PER_DISH = 20; // so that one order cannot empty a whole kitchen

const readCart = async (userId) => {
  const cart = await Cart.findOne({ user: userId })
    .populate("items.foodItem", "name price images stock isVeg")
    .populate("restaurant", "name");
  if (!cart) return EMPTY;
  // A dish the restaurant has deleted simply disappears from the cart.
  return { restaurant: cart.restaurant, items: cart.items.filter((line) => line.foodItem) };
};

// "inCart" is how many are in the cart now. Asking for fewer is always allowed:
// if the stock fell below the cart, going down is the only way out.
const checkQuantity = (quantity, foodItem, inCart = 0) => {
  if (!Number.isInteger(quantity) || quantity < 1) {
    throw new ErrorHandler("The quantity must be a whole number, 1 or more", 400);
  }
  if (quantity <= inCart) return;
  if (quantity > MAX_PER_DISH) {
    throw new ErrorHandler(`One order can have at most ${MAX_PER_DISH} of the same dish`, 400);
  }
  if (quantity > foodItem.stock) {
    const message = foodItem.stock ? `Only ${foodItem.stock} left` : "Sold out";
    throw new ErrorHandler(`${foodItem.name}: ${message}`, 409);
  }
};

const findDish = async (foodItemId) => {
  const foodItem = await FoodItem.findById(String(foodItemId));
  if (!foodItem) throw new ErrorHandler("This dish is no longer on the menu", 404);
  return foodItem;
};

exports.addItemToCart = catchAsync(async (req, res) => {
  const { foodItemId, quantity = 1, replace = false } = req.body;
  const foodItem = await findDish(foodItemId);
  checkQuantity(quantity, foodItem);

  let cart = await Cart.findOne({ user: req.user._id }).populate("restaurant", "name");
  const sameRestaurant = cart?.restaurant && String(cart.restaurant._id) === String(foodItem.restaurant);

  if (cart?.items.length && !sameRestaurant && !replace) {
    throw new ErrorHandler("Your cart has dishes from another restaurant", 409, {
      code: "OTHER_RESTAURANT",
      restaurant: cart.restaurant?.name || "another restaurant",
    });
  }

  cart = cart || new Cart({ user: req.user._id, expiresAt: req.user.expiresAt });
  if (!sameRestaurant || replace) {
    cart.restaurant = foodItem.restaurant;
    cart.items = [];
  }

  const line = cart.items.find((item) => String(item.foodItem) === foodItem.id);
  if (line) {
    checkQuantity(line.quantity + quantity, foodItem);
    line.quantity += quantity;
  } else {
    cart.items.push({ foodItem: foodItem._id, quantity });
  }
  await cart.save();
  res.status(200).json({ success: true, cart: await readCart(req.user._id) });
});

exports.updateCartItemQuantity = catchAsync(async (req, res) => {
  const { foodItemId, quantity } = req.body;
  const foodItem = await findDish(foodItemId);
  const mine = { user: req.user._id, "items.foodItem": foodItem._id };
  const cart = await Cart.findOne(mine);
  if (!cart) throw new ErrorHandler("This dish is not in your cart", 404);

  const line = cart.items.find((item) => String(item.foodItem) === foodItem.id);
  checkQuantity(quantity, foodItem, line.quantity);
  await Cart.updateOne(mine, { $set: { "items.$.quantity": quantity } });
  res.status(200).json({ success: true, cart: await readCart(req.user._id) });
});

exports.deleteCartItem = catchAsync(async (req, res) => {
  await Cart.updateOne(
    { user: req.user._id },
    { $pull: { items: { foodItem: String(req.body.foodItemId) } } },
  );
  await Cart.deleteOne({ user: req.user._id, items: { $size: 0 } });
  res.status(200).json({ success: true, cart: await readCart(req.user._id) });
});

exports.getCartItem = catchAsync(async (req, res) => {
  res.status(200).json({ success: true, data: await readCart(req.user._id) });
});
