# RoyalFeast

Order food from kitchens around Thanjavur. Every dish you add lands on a banana leaf, so you see the whole meal before
you pay.

![The home page: a banana leaf with a dish from each kitchen](docs/home.png)

## Try both sides in a minute

1. Open a kitchen and add a dish. You get a guest account by itself, so there is nothing to sign up for.
2. Go to checkout, use the sample address and place the order.
3. Open **Kitchen** in a second tab. Your ticket is there. Move it along and watch the order page follow.

The restaurants, prices and sample reviews are made up, and no food is delivered.

| Your order | The kitchen |
|---|---|
| ![An order with four steps and the dishes on a leaf](docs/order.jpg) | ![Paper tickets in three columns: new, cooking, on the way](docs/kitchen.jpg) |

## What it does

- **Customers** search dishes and kitchens, fill a cart, pay by card (Stripe) or cash, follow the order live, order it
  again, and write reviews.
- **Kitchen staff** see new orders appear and move them from the stove to the door.
- **Admins** add and remove restaurants, menu categories and dishes, and can let AI draft a dish description.
- **Guests** can order and work in the kitchen without signing up. Their data deletes itself after 24 hours, so writing a
  review needs an account.

## Built with

React 18, Redux Toolkit (RTK Query), React Router and Vite for the website. Node.js, Express and MongoDB (Mongoose) for
the API. Stripe Checkout, Cloudinary, Groq and Nodemailer are optional: the API tells the website what is switched on,
and the website hides the rest.

```
browser ── website (React) ── /api/v1 ── Express ── MongoDB
                                            ├── Stripe      card payments
                                            ├── Cloudinary  profile photos
                                            └── Groq        review summaries
```

## Problems worth reading about

[DECISIONS.md](DECISIONS.md) tells for each fix what was wrong, what the options were and why one was chosen.

- **The last plate.** Two people can order the last dish at the same moment. Checking the stock first and reducing it
  later would sell it twice. For a cash order the API reduces it in one step that only succeeds while enough is left, and
  puts back what it took if another dish in the order is sold out. A card order is always accepted, because the money is
  already taken when the API hears of it. The stock then stops at zero.
  [`orderController.js`](backend/controllers/orderController.js)
- **Paid, then closed the tab.** An order becomes real when Stripe confirms the money, either when the customer returns or
  through a signed webhook. Both can arrive, in any order, and still make one order.
  [`orderController.js`](backend/controllers/orderController.js)
- **Two cooks, one ticket.** A cook's button sends the step the ticket was on. If someone else already moved it, the
  API answers "already moved" and the ticket does not jump two steps.
  [`kitchenController.js`](backend/controllers/kitchenController.js)
- **One cart, two tabs.** Pressing "Place order" in two tabs must not make two orders. MongoDB deletes the cart exactly
  once, and only the request that deleted it may place the order.
  [`orderController.js`](backend/controllers/orderController.js)
- **Prices come from the server.** The browser sends only which dishes and how many. The bill is worked out from the
  database.
- **A new password logs out other devices.** Login cookies are httpOnly, and tokens made before the last password
  change are refused.

## Run it on your computer

You need Node.js 24 and MongoDB.

```
npm run setup
cp backend/config/config.example.env backend/config/config.env
```

(In the Windows Command Prompt, use `copy` and `\` instead of `cp` and `/`.)

Put any long random text after `JWT_SECRET=` in `config.env`. Then use two terminals:

```
npm run api
npm run web
```

Open http://localhost:5173. The sample restaurants are added on the first start.

## Tests

```
npm test
```

The tests run the real API against a throw-away MongoDB database. They cover orders, stock, payments, the webhook,
and who may do what. GitHub runs them on every push. The website itself has no automatic tests yet.

## Where things are

| Folder | What is in it |
|---|---|
| `frontend/src/pages` | one file per page |
| `frontend/src/api.js` | every call the website makes to the API |
| `frontend/scripts/draw-dishes.mjs` | the script that draws the dish pictures |
| `backend/controllers` | what each API address does |
| `backend/services` | review summaries and dish descriptions from the AI service |
| `backend/models` | what is stored in MongoDB |
| `backend/data` | the sample restaurants |
| `api/index.js`, `vercel.json` | how it runs on Vercel, see [DEPLOY.md](DEPLOY.md) |

## Background

The first version followed a MERN course. This version has its own design, drawings and data, and a new order, payment
and kitchen flow. The course version is kept under the tag `course-version`.

Made by K Tharachand Chowdary.
