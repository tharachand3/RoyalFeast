const mongoose = require("mongoose");

// One menu per restaurant, split into categories such as "Tiffin" or "Sweets".
const menuSchema = new mongoose.Schema({
  restaurant: { type: mongoose.Schema.Types.ObjectId, ref: "Restaurant", index: true },
  menu: [
    {
      category: { type: String, required: true, trim: true, maxlength: 40 },
      items: [{ type: mongoose.Schema.Types.ObjectId, ref: "FoodItem" }],
    },
  ],
});

module.exports = mongoose.model("Menu", menuSchema);
