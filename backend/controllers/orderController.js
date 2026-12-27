const Order = require("../models/order");
const FoodItem = require("../models/foodItem");
const Cart = require("../models/cartModel");
const ErrorHandler = require("../utils/errorHandler");
const catchAsync = require("../middlewares/catchAsyncErrors");
const stripeConfig = require("../config/stripe");
const { features, frontendUrl } = require("../config/env");

const DELIVERY_CHARGE = 55;
const toRupees = (amount) => Math.round(amount * 100) / 100;
const toPaise = (amount) => Math.round(amount * 100);

// The bill always comes from the database. The browser only says where to
// deliver and how to pay, so nobody can change a price.
const billFromCart = async (userId) => {
  const cart = await Cart.findOne({ user: userId }).populate("items.foodItem");
  const lines = (cart?.items || []).filter((line) => line.foodItem);
  if (!lines.length) throw new ErrorHandler("Your cart is empty", 400);

  const short = lines.find((line) => line.foodItem.stock < line.quantity);
  if (short) {
    const { name, stock } = short.foodItem;
    throw new ErrorHandler(stock ? `Only ${stock} of "${name}" left` : `"${name}" is sold out`, 409);
  }

  const orderItems = lines.map(({ foodItem, quantity }) => ({
    fooditem: foodItem._id,
    name: foodItem.name,
    image: foodItem.images[0]?.url,
    price: foodItem.price,
    quantity,
  }));
  const itemsPrice = toRupees(orderItems.reduce((sum, item) => sum + item.price * item.quantity, 0));

  return {
    cartId: cart._id,
    restaurant: cart.restaurant,
    orderItems,
    itemsPrice,
    deliveryCharge: DELIVERY_CHARGE,
    finalTotal: toRupees(itemsPrice + DELIVERY_CHARGE),
  };
};

const putBack = async (items) => {
  for (const { fooditem, quantity } of items) {
    await FoodItem.updateOne({ _id: fooditem }, { $inc: { stock: quantity } });
  }
};

// "stock is enough" is part of the update itself, so two people can never buy
// the same last plate. If one dish fails, the others are put back.
// Guests only practise: their orders delete themselves, so their plates would be
// lost. That is why both functions below are skipped for guest orders.
const reserveStock = async (items) => {
  const taken = [];
  for (const item of items) {
    const { modifiedCount } = await FoodItem.updateOne(
      { _id: item.fooditem, stock: { $gte: item.quantity } },
      { $inc: { stock: -item.quantity } },
    );
    if (!modifiedCount) {
      await putBack(taken);
      throw new ErrorHandler(`"${item.name}" just sold out`, 409);
    }
    taken.push(item);
  }
};

// After a card payment the money is already taken, so we never refuse the
// order here. The stock simply stops at zero.
const takeFromStock = (items) =>
  Promise.all(
    items.map(({ fooditem, quantity }) =>
      FoodItem.updateOne({ _id: fooditem }, [
        { $set: { stock: { $max: [0, { $subtract: ["$stock", quantity] }] } } },
      ]),
    ),
  );

const startCardPayment = async (order, email) => {
  const session = await stripeConfig.getStripe().checkout.sessions.create({
    mode: "payment",
    customer_email: email,
    client_reference_id: order.id,
    metadata: { orderId: order.id },
    line_items: [
      ...order.orderItems.map((item) => ({ name: item.name, price: item.price, quantity: item.quantity })),
      { name: "Delivery", price: order.deliveryCharge, quantity: 1 },
    ].map((line) => ({
      quantity: line.quantity,
      price_data: {
        currency: "inr",
        unit_amount: toPaise(line.price),
        product_data: { name: line.name },
      },
    })),
    success_url: `${frontendUrl()}/payment?session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: `${frontendUrl()}/cart`,
  });

  order.paymentInfo = { sessionId: session.id, status: "unpaid" };
  await order.save();
  return session.url;
};

// A customer can leave Stripe's page open and order the same cart again in
// another tab. The older page is closed first, so nobody pays twice.
const closeOldPayments = async (userId) => {
  if (!features().cardPayments) return;
  const { sessions } = stripeConfig.getStripe().checkout;

  // Stripe only closes a page that is still open. Otherwise ask what happened to it.
  const close = async (sessionId) => {
    try {
      return await sessions.expire(sessionId).catch(() => sessions.retrieve(sessionId));
    } catch (error) {
      if (error.statusCode === 404) return { status: "expired" }; // unknown to Stripe, so nobody can pay it
      throw error;
    }
  };

  for (const order of await Order.find({ user: userId, orderStatus: "Awaiting payment" })) {
    const session = await close(order.paymentInfo.sessionId);
    if (session.payment_status === "paid") {
      await markPaid(session);
      throw alreadyOrdered("Your card payment has just arrived, so this cart is already ordered.");
    }
    if (session.status === "expired") {
      await Order.deleteOne({ _id: order._id, orderStatus: "Awaiting payment" });
    }
  }
};

const alreadyOrdered = (message) => new ErrorHandler(message, 409, { code: "ALREADY_ORDERED" });

const placeCashOrder = async (order, cartId) => {
  if (!order.isGuestOrder) await reserveStock(order.orderItems);
  let mine = false;
  try {
    // A cart can be deleted only once. Whoever deletes it may place the order, so
    // a double click or a second tab cannot turn one cart into two orders.
    mine = (await Cart.deleteOne({ _id: cartId })).deletedCount === 1;
    if (!mine) throw alreadyOrdered("This cart is already ordered.");
    await order.save();
  } catch (error) {
    if (!order.isGuestOrder) await putBack(order.orderItems);
    if (mine) {
      const items = order.orderItems.map(({ fooditem, quantity }) => ({ foodItem: fooditem, quantity }));
      // If the customer already started another cart, that one stays.
      const { user, restaurant, expiresAt } = order;
      await Cart.create({ user, restaurant, expiresAt, items }).catch(() => {});
    }
    throw error;
  }
};

// POST /api/v1/eats/orders/checkout
exports.checkout = catchAsync(async (req, res) => {
  const { deliveryInfo = {}, paymentMethod, note } = req.body;
  if (!["cash", "card"].includes(paymentMethod)) {
    throw new ErrorHandler("Please choose how you want to pay", 400);
  }
  if (paymentMethod === "card" && !features().cardPayments) {
    throw new ErrorHandler("Card payments are switched off. Please choose cash on delivery.", 400);
  }

  const { address, city, postalCode, phoneNo } = deliveryInfo;
  const firstStatus = paymentMethod === "card" ? "Awaiting payment" : "Placed";
  const { cartId, ...bill } = await billFromCart(req.user._id);
  const order = new Order({
    ...bill,
    user: req.user._id,
    deliveryInfo: { address, city, postalCode, phoneNo },
    note,
    paymentMethod,
    orderStatus: firstStatus,
    statusHistory: [{ status: firstStatus }],
    isGuestOrder: req.user.isGuest,
    expiresAt: req.user.expiresAt,
  });
  await order.validate(); // a wrong address stops here, before anything is touched
  await closeOldPayments(req.user._id);

  if (paymentMethod === "card") {
    const url = await startCardPayment(order, req.user.isGuest ? undefined : req.user.email);
    return res.status(200).json({ success: true, url });
  }

  await placeCashOrder(order, cartId);
  res.status(200).json({ success: true, order });
});

// Marks an order as paid. It is safe to run twice: only an order that is still
// "Awaiting payment" changes, so a refresh or a second message from Stripe
// finds nothing left to do.
const markPaid = async (session) => {
  const order = await Order.findOneAndUpdate(
    { "paymentInfo.sessionId": session.id, orderStatus: "Awaiting payment" },
    {
      $set: {
        orderStatus: "Placed",
        paidAt: new Date(),
        "paymentInfo.id": session.payment_intent,
        "paymentInfo.status": "paid",
      },
      $push: { statusHistory: { status: "Placed" } },
    },
    { new: true },
  );
  if (order) {
    if (!order.isGuestOrder) await takeFromStock(order.orderItems);
    // Only the paid dishes leave the cart. The customer may have started a new one.
    const paidFor = order.orderItems.map((item) => item.fooditem);
    await Cart.updateOne({ user: order.user }, { $pull: { items: { foodItem: { $in: paidFor } } } });
    await Cart.deleteOne({ user: order.user, items: { $size: 0 } });
  }
};

// POST /api/v1/eats/orders/confirm - the customer comes back from Stripe
exports.confirmPayment = catchAsync(async (req, res) => {
  const sessionId = String(req.body.session_id || "");
  const mine = { user: req.user._id, "paymentInfo.sessionId": sessionId };
  if (!sessionId || !(await Order.exists(mine))) {
    throw new ErrorHandler("We could not find this payment in your account", 404);
  }

  // Ask Stripe itself. The address bar of a browser proves nothing.
  const session = await stripeConfig.getStripe().checkout.sessions.retrieve(sessionId);
  if (session.payment_status !== "paid") {
    throw new ErrorHandler("Stripe has not received this payment.", 402);
  }

  await markPaid(session);
  res.status(200).json({ success: true, order: await Order.findOne(mine) });
});

// POST /api/v1/payments/webhook - Stripe tells us directly, which also covers
// customers who pay and then close the tab.
exports.stripeWebhook = catchAsync(async (req, res) => {
  if (!process.env.STRIPE_WEBHOOK_SECRET) {
    throw new ErrorHandler("The payment webhook is not set up", 503);
  }

  let event;
  try {
    event = stripeConfig
      .getStripe()
      .webhooks.constructEvent(req.body, req.headers["stripe-signature"], process.env.STRIPE_WEBHOOK_SECRET);
  } catch {
    throw new ErrorHandler("This message is not signed by Stripe", 400);
  }

  if (event.type === "checkout.session.completed" && event.data.object.payment_status === "paid") {
    await markPaid(event.data.object);
  }
  res.status(200).json({ received: true });
});

// GET /api/v1/eats/orders/:id
exports.getSingleOrder = catchAsync(async (req, res) => {
  // The owner is part of the search. For anyone else the order does not exist.
  const filter = { _id: req.params.id };
  if (req.user.role !== "admin") filter.user = req.user._id;

  const order = await Order.findOne(filter).populate("restaurant", "name address images");
  if (!order) throw new ErrorHandler("No order found with this id", 404);
  res.status(200).json({ success: true, order });
});

// GET /api/v1/eats/orders/me/myOrders
exports.myOrders = catchAsync(async (req, res) => {
  const orders = await Order.find({ user: req.user._id, orderStatus: { $ne: "Awaiting payment" } })
    .sort("-createdAt")
    .limit(50)
    .populate("restaurant", "name images");
  res.status(200).json({ success: true, orders });
});
