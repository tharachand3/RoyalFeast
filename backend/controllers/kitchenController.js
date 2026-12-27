const Order = require("../models/order");
const ErrorHandler = require("../utils/errorHandler");
const catchAsync = require("../middlewares/catchAsyncErrors");

const NEXT_STEP = { Placed: "Cooking", Cooking: "On the way", "On the way": "Delivered" };

// Which orders may this person see?
const visibleTo = (user) => {
  if (user.role === "admin") return {};
  if (user.isGuest) return { isGuestOrder: true };
  return { restaurant: user.restaurant };
};

// A note may hold something personal. Real staff need it, but in the demo
// kitchen, which every guest can open, it is shown only to its writer.
const mayReadNote = (user, order) => !user.isGuest || String(order.user?._id) === user.id;

// GET /api/v1/kitchen/orders
exports.activeOrders = catchAsync(async (req, res) => {
  const orders = await Order.find({
    ...visibleTo(req.user),
    orderStatus: { $in: Object.keys(NEXT_STEP) },
  })
    .sort("createdAt")
    .limit(60)
    .populate("user", "name")
    .populate("restaurant", "name");

  // Cooks need the dishes and a first name, not the address or phone number.
  res.status(200).json({
    success: true,
    orders: orders.map((order) => ({
      _id: order._id,
      restaurant: order.restaurant?.name,
      customer: (order.user?.name || "Customer").split(" ")[0],
      items: order.orderItems.map(({ name, quantity }) => ({ name, quantity })),
      note: mayReadNote(req.user, order) ? order.note : undefined,
      status: order.orderStatus,
      createdAt: order.createdAt,
    })),
  });
});

// PATCH /api/v1/kitchen/orders/:id/next
exports.moveToNextStep = catchAsync(async (req, res) => {
  const { from } = req.body;
  const next = NEXT_STEP[from];
  if (!next) throw new ErrorHandler("This order cannot move any further", 400);

  const mine = { _id: req.params.id, ...visibleTo(req.user) };
  // "from" must still be true in the database, so a double click moves the
  // order one step and not two.
  const order = await Order.findOneAndUpdate(
    { ...mine, orderStatus: from },
    { $set: { orderStatus: next }, $push: { statusHistory: { status: next } } },
    { new: true },
  );
  if (!order) {
    if (!(await Order.exists(mine))) throw new ErrorHandler("No order found with this id", 404);
    throw new ErrorHandler("Someone already moved this order", 409);
  }
  res.status(200).json({ success: true, status: order.orderStatus });
});
