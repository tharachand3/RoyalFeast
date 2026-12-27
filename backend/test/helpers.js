// Starts the real app on a throw-away database, so tests never touch real data.
const crypto = require("crypto");

process.env.NODE_ENV = "test";
process.env.JWT_SECRET = "only-used-by-the-tests";
const server = process.env.TEST_DB_SERVER || "mongodb://127.0.0.1:27017";
process.env.DB_URI = `${server}/royalfeast_test_${crypto.randomBytes(4).toString("hex")}`;

const mongoose = require("mongoose");
const request = require("supertest");

const app = require("../app");
const connectDatabase = require("../config/database");
const User = require("../models/user");
const Restaurant = require("../models/restaurant");
const FoodItem = require("../models/foodItem");
const Menu = require("../models/menu");

const start = async () => {
  await connectDatabase();
  await Promise.all(Object.values(mongoose.models).map((model) => model.init()));
};

const stop = async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.disconnect();
};

let counter = 0;
const PASSWORD = "secret-123";

// Creates a person and returns a browser-like client that is already logged in.
const login = async (name, extra = {}) => {
  counter += 1;
  const email = `${name.toLowerCase().replace(/\s+/g, "-")}${counter}@example.com`;
  const user = await User.create({
    name,
    email,
    password: PASSWORD,
    passwordConfirm: PASSWORD,
    phoneNumber: "9000000000",
    ...extra,
  });
  const client = request.agent(app);
  await client.post("/api/v1/users/login").send({ email, password: PASSWORD }).expect(200);
  return { client, user, email };
};

// A visitor who came in without signing up.
const loginAsGuest = async () => {
  const client = request.agent(app);
  const { body } = await client.post("/api/v1/users/guest").send({}).expect(201);
  return { client, user: body.data.user };
};

const makeRestaurant = async (name = "The Full Leaf", dishes = [{}]) => {
  const restaurant = await Restaurant.create({
    name,
    address: "East Main Street, Thanjavur",
    location: { type: "Point", coordinates: [79.13, 10.78] },
    images: [{ public_id: "demo", url: "/dishes/meals.svg" }],
  });
  const items = await FoodItem.create(
    dishes.map((dish, index) => ({
      name: `Dish ${index + 1}`,
      price: 120,
      description: "Test dish",
      stock: 10,
      images: [{ public_id: "demo", url: "/dishes/meals.svg" }],
      restaurant: restaurant._id,
      ...dish,
    })),
  );
  await Menu.create({
    restaurant: restaurant._id,
    menu: [{ category: "Meals", items: items.map((item) => item._id) }],
  });
  return { restaurant, items };
};

const addToCart = (client, item, quantity = 1) =>
  client.post("/api/v1/eats/cart/add-to-cart").send({ foodItemId: item.id, quantity });

const ADDRESS = {
  address: "12 Test Street",
  city: "Thanjavur",
  postalCode: "613401",
  phoneNo: "9000000000",
};

module.exports = {
  app,
  request,
  start,
  stop,
  login,
  loginAsGuest,
  makeRestaurant,
  addToCart,
  ADDRESS,
  PASSWORD,
};
