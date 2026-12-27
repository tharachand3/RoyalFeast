# Putting RoyalFeast online

The website and the API run as one Vercel project, so they share one address. The data is in MongoDB Atlas. Both have
free plans that do not expire.

## 1. Create the project

1. In Vercel, choose **Add New**, then **Project**, and import this repository. If it is not in the list, choose
   **Adjust GitHub App Permissions** and allow it.
2. Leave the build settings as they are. `vercel.json` already has them.
3. Under **Environment Variables**, add:

   | Name | Value |
   |---|---|
   | `JWT_SECRET` | a long random text, see below |
   | `SEED_DEMO_DATA` | `true` |

   To make the random text: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"`
4. Choose **Deploy**. The site opens, but it has no data yet.

## 2. Add the database

1. Open https://vercel.com/marketplace/mongodbatlas and choose **Install**. Take the **Free** cluster, the **Free plan** and
   the region closest to your visitors. For India that is Mumbai.
2. When the cluster is ready, connect it to this project: **Projects**, then **Connect Project**. Vercel fills in
   `MONGODB_URI` by itself.
3. Open **Deployments** and redeploy the latest one, so it can see the new setting.

The first visit adds the sample restaurants.

You can also use a cluster you already have. Add its address as `DB_URI`, and allow access from anywhere (`0.0.0.0/0`)
in Atlas under **Network Access**, because Vercel has no fixed address. The database is still protected by its password.

## 3. Optional features

The website hides whatever is not set up, so nothing looks broken without these. Add the names from
`backend/config/config.example.env` in **Settings**, **Environment Variables**, then redeploy. Leave out `FRONTEND_URL`:
online the site finds its own address, and `localhost` from the example file would send card customers to the wrong place.

| Feature | Needs |
|---|---|
| Card payments | `STRIPE_SECRET_KEY` (use the test key, `sk_test_...`) |
| Orders arrive even if the customer closes the tab after paying | `STRIPE_WEBHOOK_SECRET` |
| Profile photos | the three `CLOUDINARY_` keys |
| Review summaries and dish descriptions | `GROQ_API_KEY` |
| Password reset emails | the `EMAIL_` settings |

For the webhook, add an endpoint in Stripe with the address `https://YOUR-SITE/api/v1/payments/webhook` and the event
`checkout.session.completed`.

## 4. How it stays online

- Every push to `main` is tested on GitHub. When the repository is connected under **Settings**, **Git**, Vercel also
  publishes it.
- The site runs on Node.js 24, the version that the tests use. `package.json` says so.
- Atlas pauses a free cluster that nobody uses for 30 days. Vercel opens `/api/v1/health` once a day, which reads from
  the database, so that never happens.
- A preview of another branch uses its own database, `royalfeast_preview`, and never the live one.
- Guest accounts, their carts and their orders delete themselves after 24 hours, so the free storage does not fill up.

If something does look wrong, open `/api/v1/health` first. It says whether the login secret is set and whether the
database can be reached.

If only some of the sample restaurants are there, the server was stopped while it added them. Delete the collections
`restaurants`, `fooditems`, `menus` and `notes` in Atlas. The next visit adds everything again. Do this only on a site
without real restaurants.

## Make yourself an admin

Sign up on the website, then run this on your computer with `DB_URI` in `backend/config/config.env` set to the online
database:

```
npm run make-admin --prefix backend -- you@example.com
```

Afterwards set `DB_URI` back to the database on your computer. Otherwise `npm run api` works on the live data.
