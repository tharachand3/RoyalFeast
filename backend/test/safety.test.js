// Behaviour that already worked but had no test. These came first, so that
// "all tests pass" really means something while other things are being fixed.
const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { app, request, start, stop, login, makeRestaurant, addToCart, ADDRESS } = require("./helpers");
const stripe = require("./fakeStripe");
const FoodItem = require("../models/foodItem");
const User = require("../models/user");

before(async () => {
  await start();
  stripe.install();
});
after(stop);

const checkout = (client, paymentMethod) =>
  client.post("/api/v1/eats/orders/checkout").send({ deliveryInfo: ADDRESS, paymentMethod });

test("my orders shows only my own orders", async () => {
  const { items } = await makeRestaurant("Own list");
  const anu = await login("Anu");
  const bala = await login("Bala");
  await addToCart(anu.client, items[0]).expect(200);
  const { body } = await checkout(anu.client, "cash").expect(200);

  const mine = await anu.client.get("/api/v1/eats/orders/me/myOrders").expect(200);
  assert.deepEqual(mine.body.orders.map((order) => order._id), [body.order._id]);
  const other = await bala.client.get("/api/v1/eats/orders/me/myOrders").expect(200);
  assert.deepEqual(other.body.orders, []);
});

test("a normal customer cannot change a price, add a dish or delete a category", async () => {
  const { restaurant, items } = await makeRestaurant("Admin only", [{ price: 120 }]);
  const { client } = await login("Curious");
  const menus = `/api/v1/eats/stores/${restaurant.id}/menus`;
  const { body } = await client.get(menus).expect(200);
  const [part] = body.data.menu;

  await client.patch(`/api/v1/eats/item/${items[0].id}`).send({ price: 1 }).expect(403);
  await client.post(`${menus}/${part._id}/items`).send({ name: "Free", price: 1 }).expect(403);
  await client.delete(`${menus}/${part._id}`).expect(403);
  assert.equal((await FoodItem.findById(items[0]._id)).price, 120);
});

test("signing up never makes an admin, whatever the request says", async () => {
  const client = request.agent(app);
  await client
    .post("/api/v1/users/signup")
    .send({
      name: "Sneaky",
      email: "sneaky@example.com",
      phoneNumber: "9000000000",
      password: "secret-123",
      passwordConfirm: "secret-123",
      role: "admin",
      isGuest: true,
    })
    .expect(201);
  const saved = await User.findOne({ email: "sneaky@example.com" });
  assert.equal(saved.role, "user");
  assert.equal(saved.isGuest, false);
  const { body } = await client.get("/api/v1/users/me").expect(200);
  assert.equal(body.user.name, "Sneaky", "signing up also logs you in");
});

test("if one dish just sold out, the other dishes of that order are put back", async () => {
  const { items } = await makeRestaurant("Put back", [{ stock: 10 }, { stock: 1 }]);
  const people = await Promise.all([login("Fast"), login("Slow")]);
  for (const person of people) {
    await addToCart(person.client, items[0], 2).expect(200);
    await addToCart(person.client, items[1], 1).expect(200);
  }

  const answers = await Promise.all(people.map((person) => checkout(person.client, "cash")));
  assert.deepEqual(answers.map((answer) => answer.status).sort(), [200, 409]);
  assert.equal((await FoodItem.findById(items[0]._id)).stock, 8, "only one order took its 2 plates");
  assert.equal((await FoodItem.findById(items[1]._id)).stock, 0);
});

test("a card order is accepted when the stock ran out meanwhile, and stock stops at zero", async () => {
  const { items } = await makeRestaurant("Paid already", [{ stock: 3 }]);
  const { client } = await login("Payer");
  await addToCart(client, items[0], 3).expect(200);
  const { body } = await checkout(client, "card").expect(200);
  await FoodItem.updateOne({ _id: items[0]._id }, { $set: { stock: 1 } });

  const session_id = body.url.split("/").pop();
  stripe.pay(session_id);
  await client.post("/api/v1/eats/orders/confirm").send({ session_id }).expect(200);
  assert.equal((await FoodItem.findById(items[0]._id)).stock, 0);
});

test("a password reset link works once, and not after its time is over", async () => {
  const { user, email } = await login("Forgetful");
  const account = await User.findById(user._id);
  const token = account.createPasswordResetToken();
  await account.save({ validateBeforeSave: false });
  const reset = (password) =>
    request(app).patch(`/api/v1/users/resetPassword/${token}`).send({ password, passwordConfirm: password });

  await reset("new-secret-1").expect(200);
  await reset("new-secret-2").expect(400);
  await request(app).post("/api/v1/users/login").send({ email, password: "new-secret-1" }).expect(200);

  const again = await User.findById(user._id);
  const late = again.createPasswordResetToken();
  again.passwordResetExpires = new Date(Date.now() - 1000);
  await again.save({ validateBeforeSave: false });
  await request(app)
    .patch(`/api/v1/users/resetPassword/${late}`)
    .send({ password: "new-secret-3", passwordConfirm: "new-secret-3" })
    .expect(400);
});
