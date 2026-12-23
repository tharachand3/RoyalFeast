const mongoose = require("mongoose");

const restaurantSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, "Please enter the restaurant name"],
    trim: true,
    maxlength: [100, "Restaurant name cannot exceed 100 characters"],
  },
  isVeg: { type: Boolean, default: false },
  address: { type: String, required: [true, "Please enter the restaurant address"] },
  tagline: { type: String, default: "", maxlength: 120 },
  ratings: { type: Number, default: 0 },
  numOfReviews: { type: Number, default: 0 },
  // GeoJSON order: longitude first, then latitude.
  location: {
    type: { type: String, enum: ["Point"], default: "Point" },
    coordinates: { type: [Number], default: undefined },
  },
  reviews: [
    {
      user: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
      name: { type: String, required: true },
      rating: { type: Number, required: true, min: 1, max: 5 },
      Comment: { type: String, required: true, maxlength: 500 },
      createdAt: { type: Date, default: Date.now },
    },
  ],

  // Written by the AI from the reviews above.
  reviewSentiment: { type: String, enum: ["positive", "negative", "mixed"] },
  reviewSummaryBullets: [String],
  reviewTopMentions: [String],

  images: [{ public_id: { type: String, default: "default" }, url: { type: String, required: true } }],
  createdAt: { type: Date, default: Date.now },
});

restaurantSchema.index({ location: "2dsphere" });

module.exports = mongoose.model("Restaurant", restaurantSchema);
