const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const {
  app, request, start, stop, login, loginAsGuest, makeRestaurant, addToCart, ADDRESS, PASSWORD,
} = require("./helpers");
const Restaurant = require("../models/restaurant");
const Menu = require("../models/menu");
const FoodItem = require("../models/foodItem");
const Order = require("../models/order");
const User = require("../models/user");
const Cart = require("../models/cartModel");

before(start);
after(stop);

test("AI routes are for admins only", async () => {
  const dish = { name: "Dosa", category: "Tiffin", spiceLevel: "Mild", price: 60 };
  await request(app).post("/api/v1/ai/generate-food-ai").send(dish).expect(401);
  const { client } = await login("Normal");
  await client.post("/api/v1/ai/generate-food-ai").send(dish).expect(403);
});

test("reviews need a login, use the real name, and count once per person", async () => {
  const { restaurant } = await makeRestaurant("Reviews");
  const url = `/api/v1/eats/stores/${restaurant.id}/reviews`;
  await request(app).post(url).send({ rating: 5, comment: "Fake" }).expect(401);

  const { client } = await login("Meena");
  await client.post(url).send({ rating: 9, comment: "Too high" }).expect(400);
  await client.post(url).send({ rating: 2, comment: "Cold sambar", name: "Someone else" }).expect(200);
  await client.post(url).send({ rating: 4, comment: "Much better today" }).expect(200);

  const saved = await Restaurant.findById(restaurant.id);
  assert.equal(saved.reviews.length, 1);
  assert.equal(saved.reviews[0].name, "Meena");
  assert.equal(saved.reviews[0].Comment, "Much better today");
  assert.equal(saved.ratings, 4);
});

test("a guest cannot leave a review, because reviews stay for good", async () => {
  const { restaurant } = await makeRestaurant("Guest review");
  const { client } = await loginAsGuest();
  const { body } = await client
    .post(`/api/v1/eats/stores/${restaurant.id}/reviews`)
    .send({ rating: 1, comment: "Just passing by" })
    .expect(403);
  assert.match(body.message, /account/);
  assert.equal((await Restaurant.findById(restaurant.id)).reviews.length, 0);
});

test("only admins can change restaurants, menus and dishes", async () => {
  const { restaurant, items } = await makeRestaurant("Locked");
  const { client } = await login("Visitor");
  await client.post("/api/v1/eats/stores").send({ name: "Mine" }).expect(403);
  await client.delete(`/api/v1/eats/stores/${restaurant.id}`).expect(403);
  await client.post(`/api/v1/eats/stores/${restaurant.id}/menus`).send({ category: "X" }).expect(403);
  await client.delete(`/api/v1/eats/item/${items[0].id}`).expect(403);
});

test("an admin can add a second category, add a dish to it, and delete both", async () => {
  const { restaurant } = await makeRestaurant("Admin menu");
  const { client } = await login("Boss", { role: "admin" });
  const menus = `/api/v1/eats/stores/${restaurant.id}/menus`;

  await client.post(menus).send({ category: "Sweets" }).expect(201);
  let { body } = await client.get(menus).expect(200);
  assert.deepEqual(body.data.menu.map((part) => part.category), ["Meals", "Sweets"]);

  const sweets = body.data.menu[1];
  await client
    .post(`${menus}/${sweets._id}/items`)
    .send({ name: "Kesari", price: 40, description: "Warm", stock: 5, isVeg: true, imageUrl: "/dishes/kesari.svg" })
    .expect(201);
  ({ body } = await client.get(menus).expect(200));
  const kesari = body.data.menu[1].items[0];
  assert.equal(kesari.name, "Kesari");

  await client.delete(`/api/v1/eats/item/${kesari._id}`).expect(204);
  await client.delete(`${menus}/${sweets._id}`).expect(204);
  ({ body } = await client.get(menus).expect(200));
  assert.deepEqual(body.data.menu.map((part) => part.category), ["Meals"]);
});

test("deleting a restaurant also removes its menu and dishes", async () => {
  const { restaurant } = await makeRestaurant("Closing");
  const { client } = await login("Owner", { role: "admin" });
  await client.delete(`/api/v1/eats/stores/${restaurant.id}`).expect(204);
  assert.equal(await Menu.countDocuments({ restaurant: restaurant._id }), 0);
  assert.equal(await FoodItem.countDocuments({ restaurant: restaurant._id }), 0);
});

test("adding from a second restaurant asks first instead of emptying the cart", async () => {
  const first = await makeRestaurant("First place");
  const second = await makeRestaurant("Second place");
  const { client } = await login("Kavya");
  await addToCart(client, first.items[0]).expect(200);

  const { body } = await addToCart(client, second.items[0]).expect(409);
  assert.equal(body.code, "OTHER_RESTAURANT");
  assert.equal(body.restaurant, "First place");

  const replaced = await client
    .post("/api/v1/eats/cart/add-to-cart")
    .send({ foodItemId: second.items[0].id, quantity: 1, replace: true })
    .expect(200);
  assert.equal(replaced.body.cart.restaurant.name, "Second place");
  assert.equal(replaced.body.cart.items.length, 1);
});

test("asking for a fresh cart also empties a cart from the same restaurant", async () => {
  const { items } = await makeRestaurant("Again", [{}, {}]);
  const { client } = await login("Regular");
  await addToCart(client, items[0], 2).expect(200);
  await addToCart(client, items[1], 1).expect(200);
  const { body } = await client
    .post("/api/v1/eats/cart/add-to-cart")
    .send({ foodItemId: items[0].id, quantity: 2, replace: true })
    .expect(200);
  assert.deepEqual(body.cart.items.map((line) => line.quantity), [2]);
});

test("the cart refuses silly quantities", async () => {
  const { items } = await makeRestaurant("Quantities", [{ stock: 3 }]);
  const { client } = await login("Quinn");
  for (const quantity of [0, -5, 1.5, "abc", 4]) {
    const response = await addToCart(client, items[0], quantity);
    assert.ok([400, 409].includes(response.status), `quantity ${quantity} gave ${response.status}`);
  }
});

test("the cart can always be made smaller, even when the stock fell below it", async () => {
  const { items } = await makeRestaurant("Falling stock", [{ stock: 5 }]);
  const { client } = await login("Stuck");
  await addToCart(client, items[0], 5).expect(200);
  await FoodItem.updateOne({ _id: items[0]._id }, { $set: { stock: 2 } });

  const change = (quantity) =>
    client.post("/api/v1/eats/cart/update-cart-item").send({ foodItemId: items[0].id, quantity });
  const { body } = await change(4).expect(200);
  assert.equal(body.cart.items[0].quantity, 4);
  await change(5).expect(409); // more is still refused
  await change(2).expect(200);
  await change(0).expect(400);

  await client.delete("/api/v1/eats/cart/delete-cart-item").send({ foodItemId: items[0].id }).expect(200);
  const cart = await client.get("/api/v1/eats/cart/get-cart").expect(200);
  assert.deepEqual(cart.body.data.items, []);
});

test("one order can hold at most 20 of the same dish", async () => {
  const { items } = await makeRestaurant("Party", [{ stock: 500 }]);
  const { client } = await login("Hungry");
  await addToCart(client, items[0], 500).expect(400);
  await addToCart(client, items[0], 15).expect(200);
  const { body } = await addToCart(client, items[0], 6).expect(400);
  assert.match(body.message, /at most 20/);
});

test("search finds a restaurant by its name or by a dish, and odd characters are safe", async () => {
  await makeRestaurant("Paper Roast", [{ name: "Ghee Podi Idli" }]);
  const find = async (keyword) => {
    const { body } = await request(app).get("/api/v1/eats/stores").query({ keyword }).expect(200);
    return body.restaurants.map((restaurant) => restaurant.name);
  };
  assert.deepEqual(await find("paper"), ["Paper Roast"]);
  assert.deepEqual(await find("podi idli"), ["Paper Roast"]);
  assert.deepEqual(await find("(("), []);
});

test("a search shows the dish that was searched for, even if it is far down the menu", async () => {
  const names = ["Meals", "Idli", "Vada", "Pongal", "Poori", "Elaneer Payasam"];
  await makeRestaurant("Long menu", names.map((name) => ({ name })));
  const { body } = await request(app).get("/api/v1/eats/stores").query({ keyword: "elaneer" }).expect(200);
  const [place] = body.restaurants;
  assert.equal(place.dishes.length, 4);
  assert.equal(place.dishes[0].name, "Elaneer Payasam");
});

test("a guest gets a private account that deletes itself", async () => {
  const client = request.agent(app);
  const { body } = await client.post("/api/v1/users/guest").send({}).expect(201);
  assert.equal(body.data.user.isGuest, true);
  const saved = await User.findById(body.data.user._id);
  const hours = (saved.expiresAt - Date.now()) / 3_600_000;
  assert.ok(hours > 23 && hours <= 24);

  const { items } = await makeRestaurant("Guest order");
  await addToCart(client, items[0]).expect(200);
  const order = await client
    .post("/api/v1/eats/orders/checkout")
    .send({ deliveryInfo: ADDRESS, paymentMethod: "cash" })
    .expect(200);
  const savedOrder = await Order.findById(order.body.order._id);
  assert.ok(savedOrder.expiresAt, "the guest's order is deleted too");

  // In the kitchen a guest sees guests' orders, and never a real customer's.
  const real = await login("Real");
  await addToCart(real.client, items[0]).expect(200);
  await real.client
    .post("/api/v1/eats/orders/checkout")
    .send({ deliveryInfo: ADDRESS, paymentMethod: "cash" })
    .expect(200);
  const kitchen = await client.get("/api/v1/kitchen/orders").expect(200);
  assert.deepEqual(kitchen.body.orders.map((seen) => seen._id), [order.body.order._id]);
});

test("everything a guest leaves behind has a timer in the database", async () => {
  const { items } = await makeRestaurant("Timer");
  const { client, user } = await loginAsGuest();
  await addToCart(client, items[0]).expect(200);
  const cart = await Cart.findOne({ user: user._id });
  assert.equal(String(cart.expiresAt), String(new Date(user.expiresAt)));

  for (const model of [User, Order, Cart]) {
    const timers = (await model.collection.indexes()).filter((index) => index.expireAfterSeconds === 0);
    assert.deepEqual(timers.map((index) => index.key), [{ expiresAt: 1 }], model.modelName);
  }
});

test("coming in as a guest never replaces a login that is already there", async () => {
  const { client } = await login("Lakshmi");
  const { body } = await client.post("/api/v1/users/guest").send({}).expect(200);
  assert.equal(body.data.user.name, "Lakshmi");
  assert.equal((await client.get("/api/v1/users/me").expect(200)).body.user.name, "Lakshmi");

  const guest = await loginAsGuest();
  const again = await guest.client.post("/api/v1/users/guest").send({}).expect(200);
  assert.equal(again.body.data.user._id, guest.user._id, "a second click keeps the same guest and cart");
});

test("a guest in the kitchen reads only their own note", async () => {
  const { items } = await makeRestaurant("Notes");
  const [writer, reader] = [await loginAsGuest(), await loginAsGuest()];
  await addToCart(writer.client, items[0]).expect(200);
  const { body } = await writer.client
    .post("/api/v1/eats/orders/checkout")
    .send({ deliveryInfo: ADDRESS, paymentMethod: "cash", note: "Call 98xxxxxx10" })
    .expect(200);

  const noteFor = async (guest) => {
    const kitchen = await guest.client.get("/api/v1/kitchen/orders").expect(200);
    return kitchen.body.orders.find((order) => order._id === body.order._id).note;
  };
  assert.equal(await noteFor(writer), "Call 98xxxxxx10");
  assert.equal(await noteFor(reader), undefined);
});

test("the kitchen moves an order one step at a time and never sees the address", async () => {
  const { items, restaurant } = await makeRestaurant("Kitchen");
  const other = await makeRestaurant("Other kitchen");
  const customer = await login("Customer Kumar");
  const cook = await login("Cook", { role: "restaurant-owner", restaurant: restaurant._id });
  const rival = await login("Rival", { role: "restaurant-owner", restaurant: other.restaurant._id });

  await addToCart(customer.client, items[0]).expect(200);
  const { body } = await customer.client
    .post("/api/v1/eats/orders/checkout")
    .send({ deliveryInfo: ADDRESS, paymentMethod: "cash" })
    .expect(200);
  const id = body.order._id;

  await customer.client.get("/api/v1/kitchen/orders").expect(403);
  const seen = await cook.client.get("/api/v1/kitchen/orders").expect(200);
  assert.equal(seen.body.orders.length, 1);
  assert.equal(seen.body.orders[0].customer, "Customer");
  assert.ok(!JSON.stringify(seen.body).includes("12 Test Street"));
  assert.equal((await rival.client.get("/api/v1/kitchen/orders").expect(200)).body.orders.length, 0);

  const move = (client, from) => client.patch(`/api/v1/kitchen/orders/${id}/next`).send({ from });
  await move(rival.client, "Placed").expect(404);
  // A double click sends the same request twice: the order moves only once.
  const clicks = await Promise.all([move(cook.client, "Placed"), move(cook.client, "Placed")]);
  assert.deepEqual(clicks.map((click) => click.status).sort(), [200, 409]);
  await move(cook.client, "Cooking").expect(200);
  await move(cook.client, "On the way").expect(200);
  const done = await customer.client.get(`/api/v1/eats/orders/${id}`).expect(200);
  assert.equal(done.body.order.orderStatus, "Delivered");
  assert.deepEqual(
    done.body.order.statusHistory.map((step) => step.status),
    ["Placed", "Cooking", "On the way", "Delivered"],
  );
});

test("login does not accept database operators, and hides the token", async () => {
  const { email } = await login("Nila");
  await request(app).post("/api/v1/users/login").send({ email: { $gt: "" }, password: PASSWORD }).expect(400);
  const { body, headers } = await request(app)
    .post("/api/v1/users/login")
    .send({ email, password: PASSWORD })
    .expect(200);
  assert.equal(body.token, undefined);
  assert.match(headers["set-cookie"][0], /HttpOnly/);
  assert.equal(body.data.user.password, undefined);
});

test("changing the email needs the password, changing the name does not", async () => {
  const { client, email } = await login("Divya");
  const update = (body) => client.put("/api/v1/users/me/update").send(body);

  await update({ name: "Divya R", email }).expect(200);
  await update({ name: "Divya R", email: "other@example.com" }).expect(400);
  await update({ name: "Divya R", email: "other@example.com", password: "wrong-one" }).expect(400);
  assert.equal(await User.countDocuments({ email: "other@example.com" }), 0);

  const { body } = await update({ name: "Divya R", email: "other@example.com", password: PASSWORD }).expect(200);
  assert.equal(body.user.email, "other@example.com");
  assert.equal(body.user.password, undefined);
});

test("a new password logs out older sessions", async () => {
  const { client, email } = await login("Old");
  await new Promise((resolve) => setTimeout(resolve, 1100));
  const other = request.agent(app);
  await other.post("/api/v1/users/login").send({ email, password: PASSWORD }).expect(200);
  await new Promise((resolve) => setTimeout(resolve, 2100));
  await other
    .put("/api/v1/users/password/update")
    .send({ oldPassword: PASSWORD, newPassword: "brand-new-1", newPasswordConfirm: "brand-new-1" })
    .expect(200);
  await client.get("/api/v1/users/me").expect(401);
  await other.get("/api/v1/users/me").expect(200);
});

// Browsers keep copies of GET answers. The second time they only ask "has it
// changed?", and the short reply "no" (304) can lose the order to delete the cookie.
test("logging out is a POST, so it works every time and not only once", async () => {
  const { client } = await login("Leaving");
  await client.get("/api/v1/users/logout").expect(404);
  await client.get("/api/v1/users/me").expect(200);

  const { headers } = await client.post("/api/v1/users/logout").expect(200);
  assert.match(headers["set-cookie"][0], /^jwt=;/);
  await client.get("/api/v1/users/me").expect(401);
});

test("the site can ask who is logged in without causing an error", async () => {
  const nobody = await request(app).get("/api/v1/users/session").expect(200);
  assert.equal(nobody.body.user, null);
  const broken = await request(app).get("/api/v1/users/session").set("Cookie", "jwt=nonsense").expect(200);
  assert.equal(broken.body.user, null);
  const { client } = await login("Somebody");
  const { body } = await client.get("/api/v1/users/session").expect(200);
  assert.equal(body.user.name, "Somebody");
});

test("errors never show the server's internals", async () => {
  const { body } = await request(app).get("/api/v1/eats/stores/not-an-id").expect(400);
  assert.equal(body.stack, undefined);
  assert.equal(body.success, false);
});

test("a broken request is the visitor's mistake, not a server error", async () => {
  await request(app)
    .post("/api/v1/users/login")
    .set("content-type", "application/json")
    .send('{"email": ')
    .expect(400);
  await request(app).get("/api/v1/eats/stores/%E0%A4%A").expect(400);
});

test("online, the login cookie travels only over https", () => {
  const { cookieOptions } = require("../utils/sendToken");
  assert.equal(cookieOptions().secure, false, "http://localhost must still work");
  process.env.VERCEL = "1"; // Vercel sets this by itself
  try {
    assert.equal(cookieOptions().secure, true);
  } finally {
    delete process.env.VERCEL;
  }
});

test("a preview on Vercel uses its own database, not the live one", () => {
  const { databaseName } = require("../config/env");
  const atlas = "mongodb+srv://user:secret@cluster.example.net/?retryWrites=true";
  const named = "mongodb://127.0.0.1:27017/royalfeast_test";
  assert.equal(databaseName(atlas), "royalfeast");
  assert.equal(databaseName(named), undefined, "a name in the address is used as it is");

  process.env.VERCEL_ENV = "preview";
  try {
    assert.equal(databaseName(atlas), "royalfeast_preview");
    assert.equal(databaseName(named), "royalfeast_preview");
  } finally {
    delete process.env.VERCEL_ENV;
  }
});

test("a missing login secret is reported at once, and no half-made account stays behind", async () => {
  const secret = process.env.JWT_SECRET;
  process.env.JWT_SECRET = "";
  try {
    const { body } = await request(app).get("/api/v1/health").expect(503);
    assert.match(body.message, /JWT_SECRET/);
    await request(app)
      .post("/api/v1/users/signup")
      .send({
        name: "Early",
        email: "early@example.com",
        phoneNumber: "9000000000",
        password: PASSWORD,
        passwordConfirm: PASSWORD,
      })
      .expect(503);
    assert.equal(await User.countDocuments({ email: "early@example.com" }), 0);
  } finally {
    process.env.JWT_SECRET = secret;
  }
  await request(app).get("/api/v1/health").expect(200);
});

test("the site can ask what is switched on, and whether it is healthy", async () => {
  const { body } = await request(app).get("/api/v1/features").expect(200);
  assert.deepEqual(Object.keys(body.features).sort(), [
    "aiSummaries", "cardPayments", "passwordReset", "photoUpload",
  ]);
  await request(app).get("/api/v1/health").expect(200);
});
