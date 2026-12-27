const mongoose = require("mongoose");
const Restaurant = require("../models/restaurant");
const FoodItem = require("../models/foodItem");
const Menu = require("../models/menu");
const demo = require("./demo");

const picture = (name) => [{ public_id: "demo", url: `/dishes/${name}.svg` }];
const daysAgo = (days) => new Date(Date.now() - days * 24 * 60 * 60 * 1000);

// Adds one restaurant with its menu, and writes its id into the list "added".
const addPlace = async (place, added) => {
  // Oldest first, a few days apart, the way real reviews arrive.
  const reviews = place.reviews.map(([name, rating, Comment], index, all) => ({
    name,
    rating,
    Comment,
    createdAt: daysAgo((all.length - index) * 9),
  }));
  const total = reviews.reduce((sum, review) => sum + review.rating, 0);
  const restaurant = await Restaurant.create({
    name: place.name,
    tagline: place.tagline,
    address: place.address,
    isVeg: place.isVeg,
    location: { type: "Point", coordinates: place.coordinates },
    images: picture(place.image),
    reviews,
    numOfReviews: reviews.length,
    ratings: Math.round((total / reviews.length) * 10) / 10,
  });
  added.push(restaurant._id);

  const menu = [];
  for (const [category, dishes] of Object.entries(place.menu)) {
    const items = await FoodItem.insertMany(
      dishes.map(([name, price, isVeg, image, description]) => ({
        name,
        price,
        isVeg,
        description,
        images: picture(image),
        stock: 500,
        restaurant: restaurant._id,
      })),
    );
    menu.push({ category, items: items.map((item) => item._id) });
  }
  await Menu.create({ restaurant: restaurant._id, menu });
};

// Fills an empty database with sample restaurants. It never touches data that is
// already there: if there is one restaurant, it does nothing.
const seedDemoData = async () => {
  if (await Restaurant.estimatedDocumentCount()) return 0;

  // Two copies of the server can start together. Only one can create this
  // note (the _id is unique), so the restaurants are never added twice.
  const notes = mongoose.connection.collection("notes");
  try {
    await notes.insertOne({ _id: "demo-data-added", at: new Date() });
  } catch (error) {
    if (error.code === 11000) return 0;
    throw error;
  }

  const added = [];
  try {
    for (const place of demo) await addPlace(place, added);
  } catch (error) {
    // Tidy up, so that the next start finds an empty database and tries again.
    // Only the restaurants from this run are removed.
    const mine = { restaurant: { $in: added } };
    await FoodItem.deleteMany(mine);
    await Menu.deleteMany(mine);
    await Restaurant.deleteMany({ _id: { $in: added } });
    await notes.deleteOne({ _id: "demo-data-added" });
    throw error;
  }
  return demo.length;
};

module.exports = seedDemoData;

// "npm run seed" runs this file directly.
if (require.main === module) {
  require("../config/env");
  require("../config/database")()
    .then(seedDemoData)
    .then((added) => console.log(added ? `Added ${added} restaurants` : "The database already has data. Nothing changed."))
    .catch((error) => console.error(error.message))
    .finally(() => mongoose.disconnect());
}
