// A stand-in for Stripe. It remembers what we asked it to charge, and lets a
// test decide whether the customer really paid.
const stripeConfig = require("../config/stripe");

const sessions = new Map();

const fakeStripe = {
  checkout: {
    sessions: {
      create: async (params) => {
        const id = `cs_test_${sessions.size + 1}`;
        const session = {
          id,
          url: `https://checkout.stripe.test/${id}`,
          status: "open",
          payment_status: "unpaid",
          payment_intent: null,
          ...params,
        };
        sessions.set(id, session);
        return session;
      },
      retrieve: async (id) => {
        const session = sessions.get(id);
        if (!session) throw Object.assign(new Error("No such session"), { statusCode: 404 });
        return session;
      },
      // Like the real one: only a page that is still open can be closed.
      expire: async (id) => {
        const session = sessions.get(id);
        if (session?.status !== "open") throw Object.assign(new Error("Not open"), { statusCode: 400 });
        return Object.assign(session, { status: "expired" });
      },
    },
  },
};

const install = () => {
  process.env.STRIPE_SECRET_KEY = "sk_test_fake";
  stripeConfig.getStripe = () => fakeStripe;
};

const pay = (id) => {
  const session = sessions.get(id);
  if (session.status !== "open") throw new Error("This payment page is closed");
  return Object.assign(session, { status: "complete", payment_status: "paid", payment_intent: `pi_${id}` });
};

const chargedRupees = (id) => {
  const session = sessions.get(id);
  const lines = session.line_items.reduce(
    (sum, line) => sum + line.price_data.unit_amount * line.quantity,
    0,
  );
  return lines / 100;
};

module.exports = { install, pay, chargedRupees, sessions };
