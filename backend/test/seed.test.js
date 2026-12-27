const { test, before, after } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const mongoose = require("mongoose");
const path = require("node:path");
const { app, request, start, stop } = require("./helpers");
const seedDemoData = require("../data/seed");
const FoodItem = require("../models/foodItem");
const Restaurant = require("../models/restaurant");

before(start);
after(stop);

test("if adding the sample data stops halfway, the next start can do it again", async (t) => {
  const insertMany = FoodItem.insertMany.bind(FoodItem);
  let calls = 0;
  const broken = t.mock.method(FoodItem, "insertMany", (dishes) => {
    calls += 1;
    if (calls === 5) throw new Error("the database went away");
    return insertMany(dishes);
  });
  await assert.rejects(seedDemoData(), /went away/);
  broken.mock.restore();

  // The next test expects an empty database, just like the next start does.
  assert.equal(await Restaurant.countDocuments(), 0);
  assert.equal(await FoodItem.countDocuments(), 0);
  assert.equal(await mongoose.connection.collection("notes").countDocuments(), 0);
});

test("sample data is added once, even when two servers start together", async () => {
  const added = await Promise.all([seedDemoData(), seedDemoData()]);
  assert.deepEqual(added.sort((a, b) => a - b), [0, 8]);
  assert.equal(await seedDemoData(), 0);
  assert.equal(await Restaurant.countDocuments(), 8);
  const { body } = await request(app).get("/api/v1/eats/stores?sortBy=ratings").expect(200);
  assert.equal(body.count, 8);
  assert.ok(body.restaurants.every((place) => place.dishes.length > 0 && !place.reviews));
});

test("every sample dish has its picture in the website", async () => {
  const folder = path.join(__dirname, "../../frontend/public");
  const urls = await FoodItem.distinct("images.url");
  const missing = urls.filter((url) => !fs.existsSync(path.join(folder, url)));
  assert.deepEqual(missing, []);
});

test("a restaurant-only vegetarian place never lists a non-veg dish", async () => {
  const veg = await Restaurant.find({ isVeg: true }).distinct("_id");
  assert.equal(await FoodItem.countDocuments({ restaurant: { $in: veg }, isVeg: false }), 0);
});
