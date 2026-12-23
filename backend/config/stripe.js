let client = null;

// Created on first use, so the server also starts without a Stripe key.
exports.getStripe = () => {
  client = client || require("stripe")(process.env.STRIPE_SECRET_KEY);
  return client;
};
