const mongoose = require("mongoose");

// The steps an order goes through, in this order.
const STATUS = ["Awaiting payment", "Placed", "Cooking", "On the way", "Delivered"];

const orderSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  restaurant: { type: mongoose.Schema.Types.ObjectId, ref: "Restaurant", required: true },

  deliveryInfo: {
    address: {
      type: String,
      required: [true, "Please enter the delivery address"],
      trim: true,
      maxlength: [200, "The address is too long"],
    },
    city: { type: String, required: [true, "Please enter the city"], trim: true, maxlength: 60 },
    phoneNo: {
      type: String,
      required: [true, "Please enter a phone number"],
      match: [/^[0-9]{10}$/, "Please enter a 10-digit phone number"],
    },
    postalCode: {
      type: String,
      required: [true, "Please enter the PIN code"],
      match: [/^[1-9][0-9]{5}$/, "Please enter a 6-digit PIN code"],
    },
    country: { type: String, default: "India" },
  },
  note: { type: String, trim: true, maxlength: [200, "The note is too long"] },

  // Name and price are copied here, so an old bill never changes when the
  // restaurant changes its menu.
  orderItems: [
    {
      fooditem: { type: mongoose.Schema.Types.ObjectId, ref: "FoodItem", required: true },
      name: { type: String, required: true },
      image: String,
      price: { type: Number, required: true },
      quantity: { type: Number, required: true, min: 1 },
    },
  ],
  itemsPrice: { type: Number, required: true },
  deliveryCharge: { type: Number, default: 0 },
  finalTotal: { type: Number, required: true },

  paymentMethod: { type: String, enum: ["card", "cash"], default: "card" },
  paymentInfo: { id: String, status: String, sessionId: { type: String, index: true } },
  paidAt: Date,

  orderStatus: { type: String, enum: STATUS, default: "Placed", index: true },
  statusHistory: [{ _id: false, status: String, at: { type: Date, default: Date.now } }],

  isGuestOrder: { type: Boolean, default: false },
  expiresAt: { type: Date, expires: 0 }, // guests' orders delete themselves
  createdAt: { type: Date, default: Date.now },
});

orderSchema.index({ user: 1, createdAt: -1 });

module.exports = mongoose.model("Order", orderSchema);
module.exports.STATUS = STATUS;
