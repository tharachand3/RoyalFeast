const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const { app, request, start, stop, login, makeRestaurant, addToCart, ADDRESS } = require("./helpers");
const stripeConfig = require("../config/stripe");
const fake = require("./fakeStripe");
const Order = require("../models/order");

const SECRET = "whsec_only_for_tests";
const realStripe = require("stripe")("sk_test_fake");

before(async () => {
  await start();
  fake.install();
  process.env.STRIPE_WEBHOOK_SECRET = SECRET;
  // Sessions are fake, but the signature check is the real one from Stripe.
  const { checkout } = stripeConfig.getStripe();
  stripeConfig.getStripe = () => ({ checkout, webhooks: realStripe.webhooks });
});
after(stop);

const send = (event, secret) => {
  const payload = JSON.stringify(event);
  const signature = realStripe.webhooks.generateTestHeaderString({ payload, secret });
  return request(app)
    .post("/api/v1/payments/webhook")
    .set("stripe-signature", signature)
    .set("content-type", "application/json")
    .send(payload);
};

test("a customer who pays and closes the tab still gets the order", async () => {
  const { items } = await makeRestaurant("Closed tab");
  const { client, user } = await login("Tara");
  await addToCart(client, items[0]).expect(200);
  const { body } = await client
    .post("/api/v1/eats/orders/checkout")
    .send({ deliveryInfo: ADDRESS, paymentMethod: "card" })
    .expect(200);
  const session = fake.pay(body.url.split("/").pop());
  const event = { type: "checkout.session.completed", data: { object: session } };

  await send(event, "whsec_someone_else").expect(400);
  assert.equal(await Order.countDocuments({ user: user._id, orderStatus: "Placed" }), 0);

  await send(event, SECRET).expect(200);
  await send(event, SECRET).expect(200); // Stripe may send the same message twice
  const orders = await Order.find({ user: user._id });
  assert.equal(orders.length, 1);
  assert.equal(orders[0].orderStatus, "Placed");
  assert.equal(orders[0].statusHistory.filter((step) => step.status === "Placed").length, 1);
});
