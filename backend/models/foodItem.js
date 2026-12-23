const mongoose = require("mongoose");

const foodSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, "Please enter the dish name"],
    trim: true,
    maxlength: [100, "The dish name cannot exceed 100 characters"],
  },
  price: {
    type: Number,
    required: [true, "Please enter the price"],
    min: [1, "The price must be at least ₹1"],
    max: [99999, "The price is too high"],
  },
  description: { type: String, required: [true, "Please describe the dish"], maxlength: 400 },
  isVeg: { type: Boolean, default: false },
  images: [{ public_id: { type: String, default: "default" }, url: { type: String, required: true } }],
  stock: {
    type: Number,
    required: [true, "Please enter how many are available"],
    min: 0,
    max: 99999,
    default: 0,
  },
  restaurant: { type: mongoose.Schema.Types.ObjectId, ref: "Restaurant", index: true },

  // Filled in by the AI writer, if the admin uses it.
  aiTags: { type: [String], default: [] },
  aiAllergens: { type: [String], default: [] },
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model("FoodItem", foodSchema);
