const mongoose = require("mongoose");

const cartSchema = new mongoose.Schema({
  // unique: one person has one cart, even if two requests arrive together
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true },
  restaurant: { type: mongoose.Schema.Types.ObjectId, ref: "Restaurant", required: true },
  items: [
    {
      _id: false,
      foodItem: { type: mongoose.Schema.Types.ObjectId, ref: "FoodItem", required: true },
      quantity: { type: Number, required: true, min: 1 },
    },
  ],
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model("Cart", cartSchema);
