const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { start, stop, login, loginAsGuest, makeRestaurant, addToCart, ADDRESS } = require("./helpers");
const stripe = require("./fakeStripe");
const stripeConfig = require("../config/stripe");
const Order = require("../models/order");
const FoodItem = require("../models/foodItem");
const Cart = require("../models/cartModel");

before(async () => {
  await start();
  stripe.install();
});
after(stop);

const checkout = (client, body) =>
  client.post("/api/v1/eats/orders/checkout").send({ deliveryInfo: ADDRESS, ...body });

test("the price always comes from the database, never from the browser", async () => {
  const { items } = await makeRestaurant("Price", [{ price: 499 }]);
  const { client } = await login("Priya");
  await addToCart(client, items[0], 2).expect(200);

  // A cheat sends a price of 1 rupee along with the request.
  const response = await checkout(client, {
    paymentMethod: "card",
    items: [{ foodItem: { name: "Cheap", price: 1 }, quantity: 1 }],
  }).expect(200);

  const [sessionId] = response.body.url.split("/").slice(-1);
  assert.equal(stripe.chargedRupees(sessionId), 499 * 2 + 55);
});

test("an order is not confirmed until Stripe says it is paid", async () => {
  const { items } = await makeRestaurant("Unpaid");
  const { client, user } = await login("Uma");
  await addToCart(client, items[0]).expect(200);
  const { body } = await checkout(client, { paymentMethod: "card" }).expect(200);
  const session_id = body.url.split("/").pop();

  await client.post("/api/v1/eats/orders/confirm").send({ session_id }).expect(402);
  assert.equal(await Order.countDocuments({ user: user._id, orderStatus: "Placed" }), 0);

  stripe.pay(session_id);
  const paid = await client.post("/api/v1/eats/orders/confirm").send({ session_id }).expect(200);
  assert.equal(paid.body.order.orderStatus, "Placed");
  assert.equal(paid.body.order.paymentInfo.status, "paid");
});

test("one payment makes one order, even if the page is refreshed", async () => {
  const { items } = await makeRestaurant("Refresh", [{ stock: 10 }]);
  const { client, user } = await login("Ravi");
  await addToCart(client, items[0], 3).expect(200);
  const { body } = await checkout(client, { paymentMethod: "card" }).expect(200);
  const session_id = body.url.split("/").pop();
  stripe.pay(session_id);

  const answers = await Promise.all(
    [1, 2, 3].map(() => client.post("/api/v1/eats/orders/confirm").send({ session_id })),
  );
  assert.deepEqual(answers.map((answer) => answer.status), [200, 200, 200]);
  assert.equal(new Set(answers.map((answer) => answer.body.order._id)).size, 1);
  assert.equal(await Order.countDocuments({ user: user._id }), 1);
  assert.equal((await FoodItem.findById(items[0]._id)).stock, 7, "stock is taken only once");
});

test("one cart becomes one order, even if two tabs press the button together", async () => {
  const { items } = await makeRestaurant("Two tabs", [{ stock: 10 }]);
  const { client, user } = await login("Tabs");
  await addToCart(client, items[0], 3).expect(200);

  const answers = await Promise.all([1, 2, 3].map(() => checkout(client, { paymentMethod: "cash" })));
  assert.equal(answers.filter((answer) => answer.status === 200).length, 1);
  assert.equal(await Order.countDocuments({ user: user._id }), 1);
  assert.equal((await FoodItem.findById(items[0]._id)).stock, 7, "only one order takes plates");
});

test("ordering again closes the older payment page, so a cart is not paid twice", async () => {
  const { items } = await makeRestaurant("Second thoughts");
  const { client, user } = await login("Thinker");
  await addToCart(client, items[0]).expect(200);
  const first = await checkout(client, { paymentMethod: "card" }).expect(200);
  const second = await checkout(client, { paymentMethod: "card" }).expect(200);
  assert.throws(() => stripe.pay(first.body.url.split("/").pop()), /closed/);

  await checkout(client, { paymentMethod: "cash" }).expect(200);
  assert.throws(() => stripe.pay(second.body.url.split("/").pop()), /closed/);
  const orders = await Order.find({ user: user._id });
  assert.deepEqual(orders.map((order) => order.paymentMethod), ["cash"], "unpaid leftovers are gone");
});

test("a payment that has just arrived is used, instead of making a second order", async () => {
  const { items } = await makeRestaurant("Just paid");
  const { client, user } = await login("Quick");
  await addToCart(client, items[0]).expect(200);
  const { body } = await checkout(client, { paymentMethod: "card" }).expect(200);
  stripe.pay(body.url.split("/").pop()); // paid, but the page has not come back yet

  const refused = await checkout(client, { paymentMethod: "cash" }).expect(409);
  assert.equal(refused.body.code, "ALREADY_ORDERED");
  const orders = await Order.find({ user: user._id });
  assert.equal(orders.length, 1);
  assert.equal(orders[0].paymentInfo.status, "paid");
});

test("an old payment that Stripe does not know any more does not block a new order", async (t) => {
  const { items } = await makeRestaurant("New keys");
  const { client, user } = await login("Patient");
  await addToCart(client, items[0]).expect(200);
  await checkout(client, { paymentMethod: "card" }).expect(200);

  // This happens after the Stripe keys were changed to another account.
  const unknown = async () => {
    throw Object.assign(new Error("No such checkout session"), { statusCode: 404 });
  };
  const { sessions } = stripeConfig.getStripe().checkout;
  t.mock.method(sessions, "expire", unknown);
  t.mock.method(sessions, "retrieve", unknown);

  await checkout(client, { paymentMethod: "cash" }).expect(200);
  assert.equal(await Order.countDocuments({ user: user._id }), 1);
});

test("paying for one cart leaves a newer cart alone", async () => {
  const old = await makeRestaurant("Old cart");
  const fresh = await makeRestaurant("New cart");
  const { client } = await login("Busy");
  await addToCart(client, old.items[0]).expect(200);
  const { body } = await checkout(client, { paymentMethod: "card" }).expect(200);
  await client
    .post("/api/v1/eats/cart/add-to-cart")
    .send({ foodItemId: fresh.items[0].id, quantity: 3, replace: true })
    .expect(200);

  const session_id = body.url.split("/").pop();
  stripe.pay(session_id);
  await client.post("/api/v1/eats/orders/confirm").send({ session_id }).expect(200);
  const cart = await client.get("/api/v1/eats/cart/get-cart").expect(200);
  assert.equal(cart.body.data.restaurant.name, "New cart");
  assert.equal(cart.body.data.items[0].quantity, 3);
});

test("if saving an order fails, the plates and the cart come back", async (t) => {
  const { items } = await makeRestaurant("Broken save", [{ stock: 10 }]);
  const { client, user } = await login("Unlucky");
  await addToCart(client, items[0], 4).expect(200);
  t.mock.method(console, "error", () => {});
  t.mock.method(Order.prototype, "save", async () => {
    throw new Error("the database went away");
  });

  await checkout(client, { paymentMethod: "cash" }).expect(500);
  assert.equal((await FoodItem.findById(items[0]._id)).stock, 10);
  assert.equal((await Cart.findOne({ user: user._id })).items[0].quantity, 4);
});

test("nobody can confirm someone else's payment", async () => {
  const { items } = await makeRestaurant("Steal");
  const owner = await login("Owner");
  const thief = await login("Thief");
  await addToCart(owner.client, items[0]).expect(200);
  const { body } = await checkout(owner.client, { paymentMethod: "card" }).expect(200);
  const session_id = body.url.split("/").pop();
  stripe.pay(session_id);

  await thief.client.post("/api/v1/eats/orders/confirm").send({ session_id }).expect(404);
  assert.equal(await Order.countDocuments({ user: thief.user._id }), 0);
});

test("only the owner or an admin can open an order", async () => {
  const { items } = await makeRestaurant("Private");
  const alice = await login("Alice");
  const bob = await login("Bob");
  const admin = await login("Admin", { role: "admin" });
  await addToCart(bob.client, items[0]).expect(200);
  const { body } = await checkout(bob.client, { paymentMethod: "cash" }).expect(200);
  const url = `/api/v1/eats/orders/${body.order._id}`;

  const refused = await alice.client.get(url).expect(404);
  assert.ok(!JSON.stringify(refused.body).includes("12 Test Street"));
  await bob.client.get(url).expect(200);
  await admin.client.get(url).expect(200);
});

test("the order keeps the exact address and the right total", async () => {
  const { items } = await makeRestaurant("Address", [{ price: 80 }, { price: 25.5 }]);
  const { client } = await login("Asha");
  await addToCart(client, items[0], 2).expect(200);
  await addToCart(client, items[1], 1).expect(200);
  const { body } = await checkout(client, { paymentMethod: "cash" }).expect(200);

  assert.equal(body.order.deliveryInfo.address, "12 Test Street");
  assert.equal(body.order.itemsPrice, 185.5);
  assert.equal(body.order.finalTotal, 240.5);
  assert.equal(body.order.orderStatus, "Placed");
  await client.get("/api/v1/eats/cart/get-cart").expect(200).expect(({ body: cart }) => {
    assert.equal(cart.data.items.length, 0, "the cart is empty after ordering");
  });
});

test("two people cannot both buy the last plate", async () => {
  const { items } = await makeRestaurant("LastPlate", [{ stock: 1 }]);
  const people = await Promise.all([login("First"), login("Second")]);
  for (const person of people) await addToCart(person.client, items[0]).expect(200);

  const answers = await Promise.all(
    people.map((person) => checkout(person.client, { paymentMethod: "cash" })),
  );
  assert.deepEqual(answers.map((answer) => answer.status).sort(), [200, 409]);
  assert.equal((await FoodItem.findById(items[0]._id)).stock, 0);
});

test("a guest's practice order leaves the stock for real customers", async () => {
  const { items } = await makeRestaurant("Practice", [{ stock: 5 }]);
  for (const paymentMethod of ["cash", "card"]) {
    const { client } = await loginAsGuest();
    await addToCart(client, items[0], 5).expect(200);
    const { body } = await checkout(client, { paymentMethod }).expect(200);
    if (paymentMethod === "card") {
      const session_id = body.url.split("/").pop();
      stripe.pay(session_id);
      await client.post("/api/v1/eats/orders/confirm").send({ session_id }).expect(200);
    }
  }
  assert.equal((await FoodItem.findById(items[0]._id)).stock, 5);
});

test("checkout refuses an empty cart and an incomplete address", async () => {
  const { items } = await makeRestaurant("Checks");
  const { client } = await login("Chitra");
  await checkout(client, { paymentMethod: "cash" }).expect(400);
  await addToCart(client, items[0]).expect(200);
  const { body } = await checkout(client, {
    paymentMethod: "cash",
    deliveryInfo: { ...ADDRESS, postalCode: "61" },
  }).expect(400);
  assert.match(body.message, /PIN code/);
});

test("a problem between us and Stripe is logged, and the visitor sees no technical details", async (t) => {
  const { items } = await makeRestaurant("Wrong key");
  const { client } = await login("Visitor");
  await addToCart(client, items[0]).expect(200);
  // Stripe's own errors carry a statusCode too, just like ours.
  t.mock.method(stripeConfig.getStripe().checkout.sessions, "create", async () => {
    throw Object.assign(new Error("Invalid API Key provided: sk_test_*****1234"), { statusCode: 401 });
  });
  const log = t.mock.method(console, "error", () => {});

  const { body } = await checkout(client, { paymentMethod: "card" }).expect(500);
  assert.doesNotMatch(body.message, /key/i);
  assert.equal(log.mock.callCount(), 1);
});

test("order pages need a login", async () => {
  const { request, app } = require("./helpers");
  await request(app).get("/api/v1/eats/orders/me/myOrders").expect(401);
  await request(app).post("/api/v1/eats/orders/checkout").send({}).expect(401);
});
