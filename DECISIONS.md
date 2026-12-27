# Decisions

Why the code is the way it is. Each entry says what was wrong, what the options were, and why this one was chosen.
The newest entry is at the bottom.

How this round worked: eight separate checks looked at the project from different sides (does it work, errors, logic,
security, layout, accessibility, speed, tests). Every finding was tried out before it went on the list. Then the
problems were fixed one at a time on the branch `ready-to-ship`, with all tests run after each fix.

---

## 1. Tests for things that already worked

**What was wrong.** Some important rules had no test. For example, if somebody removed `user: req.user._id` from the
"my orders" search, every customer would see everybody's address, and all tests would still pass.

**Options**
1. Start fixing at once and test by hand.
2. First write tests for the rules that must never break, then start fixing.

**Choice: 2.** A test that passes before and after a change proves the change broke nothing. To be sure the new tests
can fail, each rule was broken on purpose in a copy of the project, and the right test went red every time.

**Where:** `backend/test/safety.test.js`

---

## 2. Practice orders and the stock

**What was wrong.** Guest orders are practice: they delete themselves after a day. But they still used up plates, and
nothing gave those plates back.

So one visitor could make the whole site "Sold out" for everybody, without even signing up: come in as a guest, put 500
of each dish in the cart, order for cash, and do the same at the next restaurant. About 53 requests were enough. The
website has no button to refill the plates.

**Options**
1. Give the plates back when a guest order is deleted. MongoDB deletes these orders by itself, so our code never hears
   about it. It would need a job that runs again and again.
2. Let guests order without touching the stock.

**Choice: 2.** Nobody cooks for a practice order, so it should not take a real plate. It is one `if` in two places.
There are also two limits now: at most 20 of the same dish in one order, and 60 checkouts per hour from one address.

**What it costs:** two guests can no longer show the "last plate" race to each other. Two signed-up customers still can,
and a test covers it.

**Where:** `orderController.js`, `cartController.js`, `routes/order.js`
**Tests:** "a guest's practice order leaves the stock for real customers", "one order can hold at most 20 of the same dish"

*The part about "Sold out" was added after the release. This repo is public, so a gap is described here only when the
live site no longer has it.*

---

## 3. Who can write a review

**What was wrong.** The site promises guests that everything they do is deleted after a day. That was not true for
reviews. They are stored inside the restaurant, not in the guest's account, so they stayed and kept counting. The live site shows
it: a guest left 4 stars on 23 December, guest accounts live for one day, and the review is still there.

Anyone could also come in as a new guest again and again, and leave rude or one-star reviews that nobody could remove,
not even an admin. Ten of them would pull The Full Leaf from 4.5 down to 2.0.

**Options**
1. Delete a guest's review after a day too. MongoDB can delete whole documents by a timer, but not one entry inside a
   list. We would have to clean the list and work out the stars again ourselves.
2. Ask for an account before writing a review.

**Choice: 2.** A review is something public that stays, so it should come from an account that stays. The rule is checked
on the server. The website only hides the form, because hiding a button protects nothing.

**What it costs:** a visitor who only looks around cannot try the review form.

**Where:** `restaurantController.js`, `Restaurant.jsx`
**Test:** "a guest cannot leave a review, because reviews stay for good"

---

## 4. "Nobody is logged in" and "I do not know yet" are two different things

**What was wrong.** After opening a page, the website asks the server who is logged in. Until the answer came, the code
behaved as if nobody was logged in. On a slow network this did real harm:

- A person with a full cart saw "Your leaf is empty".
- A logged-in person who pressed **Add** too early was turned into a new guest, and the real login was gone.

**Options**
1. Switch off the buttons until the answer is there. Every visitor waits, and it does not help when the answer never
   comes.
2. Let the website keep three cases apart: a user, `null` (nobody) and `undefined` (not known yet). Let the server
   refuse to replace a login that is already there.

**Choice: 2.** The website now shows "loading" or the error with **Try again** while it does not know. The important half
is on the server: if the login cookie is valid, "come in as a guest" simply answers with that same person. So the
mistake cannot happen any more, whichever button asks.

**Idea to remember:** in JavaScript, `if (!user)` is true for `null` and for `undefined`. When they mean different
things, compare with `===`.

**Where:** `authController.js` (`personHere`), `hooks.js` (`waitingFor`), and the pages that need a login
**Test:** "coming in as a guest never replaces a login that is already there"

---

## 5. A dish could get stuck in the cart

**What was wrong.** With 5 dosas in the cart and only 2 left in the kitchen, pressing minus asked for 4. The server
answered "Only 2 left" and refused. The same happened with every press, so the customer could neither order nor remove
the dish.

**Options**
1. Add a separate "Remove" button.
2. Jump to the highest number that is still possible.
3. Check the stock only when the customer asks for more, not for fewer.

**Choice: 3.** Asking for fewer is always safe, and checkout checks the stock again anyway. Option 2 changes the
customer's order without asking.

**Where:** `cartController.js` (`checkQuantity`)
**Test:** "the cart can always be made smaller, even when the stock fell below it"

---

## 6. "Order this again" made the cart grow

**What was wrong.** The button asks the server to start a fresh cart. The server did that only when the restaurant was
different. For the same restaurant, pressing the button twice gave double portions. With a cart from another restaurant,
that cart was emptied without a question. If one dish was sold out, the rest was left half done.

**Options**
1. Empty the cart in the browser first, dish by dish, then add the old order.
2. Make "start fresh" mean the same thing for every restaurant, on the server.

**Choice: 2.** It is one word in one condition (`|| replace`), and it happens in one step. The page also asks before it
empties a cart, and a sold-out dish no longer stops the other dishes.

**Where:** `cartController.js`, `Order.jsx`
**Test:** "asking for a fresh cart also empties a cart from the same restaurant"

---

## 7. One cart, one order, one payment

**What was wrong.** Nothing connected an order to the cart it came from.

- Two tabs pressing **Place order** together made two orders from one cart.
- A customer could open Stripe's page, order the same cart for cash in another tab, and then also pay on the old page.
- After a card payment the server deleted whatever cart the customer had, even a new one from another restaurant.

**Options**
1. Switch the button off after the first click. That does not help with two tabs, and a server must never trust the
   browser.
2. Use a MongoDB transaction. It needs a database cluster, so it would not run on a normal local MongoDB.
3. Use the cart itself as the ticket. MongoDB deletes one document exactly once, so only one request gets
   `deletedCount === 1`, and only that request may place the order.

**Choice: 3** for cash. If saving the order then fails, the plates and the cart are put back. For cards, the server asks
Stripe to close the older payment page before a new checkout starts. If that page was already paid, the paid order is
used and no second one is made. After a payment only the paid dishes leave the cart.

**Idea to remember:** "check first, change later" breaks when two requests come together. Let one single database step
decide who wins. The last plate and the two cooks in the README work the same way.

**Still open:** the test uses a stand-in for Stripe. Try it once with real Stripe test keys before card payments are
switched on.

**Where:** `orderController.js` (`placeCashOrder`, `closeOldPayments`, `markPaid`)
**Tests:** "one cart becomes one order, even if two tabs press the button together", "ordering again closes the older
payment page, so a cart is not paid twice", "a payment that has just arrived is used, instead of making a second order",
"paying for one cart leaves a newer cart alone", "if saving an order fails, the plates and the cart come back"

---

## 8. After paying, "we could not check" is not "you did not pay"

**What was wrong.** When a customer came back from Stripe, the website asked our server once whether the money had
arrived. If that one request failed, for example because of a weak network, the page said "Your cart is still here" and
its only button led back to the cart. A customer who had already paid was sent to pay again.

**Options**
1. Try again by itself a few times.
2. Keep the two cases apart. Only the answer 402 means "not paid". Everything else means "we do not know", and then the
   page offers **Check again**.

**Choice: 2.** Checking twice is safe, because the server never makes two orders from one payment. Trying again by
itself would hide a real problem behind a long wait.

**Where:** `PaymentReturn.jsx`
**Checked in a browser:** paid with the connection cut, then **Check again** opened the order. Not paid led back to the
cart.

---

## 9. Which error messages a visitor may see

**What was wrong.** Our errors carry a status number, and the error handler used that to decide "this message is written
for visitors". Stripe's errors carry a status number too. With a wrong Stripe key the customer would read a message
about our API key, and nothing would be in the log, so nobody would notice that card payments are broken.

**Options**
1. Put a `try/catch` around every call to Stripe. Easy to forget at the next call.
2. In the one place that answers errors, trust only errors that we wrote ourselves.

**Choice: 2.** Everything unknown is logged in full, and the visitor gets one short sentence.

**Idea to remember:** make a list of what is allowed, not of what is forbidden. New kinds of errors are then safe
without extra work.

**Where:** `middlewares/errors.js`
**Tests:** "a problem between us and Stripe is logged, and the visitor sees no technical details", "a broken request is
the visitor's mistake, not a server error"

---

## 10. Say at once when the login secret is missing

**What was wrong.** Without `JWT_SECRET` the menus loaded and the health page said that all is well, but nobody could
log in or add a dish. Signing up even saved the account and then failed, so a second try said "already in use". This
really happened on 23 December while the site was being put online: ten errors in the log in about ten minutes.

**Options**
1. Use a built-in secret when none is set. Then everybody who reads this public code could make a valid login.
2. Refuse to work, and name the missing setting.

**Choice: 2.** This is called "fail fast": a clear error at the start is easier to fix than a strange one later.

**Where:** `config/env.js` (`checkSecret`), `app.js`, `server.js`
**Test:** "a missing login secret is reported at once, and no half-made account stays behind"

---

## 11. A login that ends while the tab is open

**What was wrong.** The website asked once who is logged in and then believed it for as long as the tab stayed open.
When a guest account was deleted after its day, or the password was changed on another device, every button answered
"Please log in", but the page still showed the old name and hid the guest button. Only a reload helped.

**Options**
1. Ask the server again every few minutes. Many extra requests, and still late.
2. Listen to the answers we already get. Any answer with status 401 means that the login is over.

**Choice: 2.** All requests go through one function, so three lines cover the whole website.

**Where:** `api.js` (`askAndNoticeLogout`)
**Checked in a browser:** with the login cookie removed, the next click shows **Log in**, and the click after that starts
a new guest.

---

## 12. Changing the email needs the password

**What was wrong.** Changing the password always asked for the old one. Changing the email did not, although a password
reset goes to that email. So the two steps were not equally safe on a computer that somebody left open.

**Options**
1. Send a link to the old and the new address. This is the strongest way, but it needs email to be set up, and online it
   is not.
2. Ask for the current password when the email changes.

**Choice: 2.** Changing only the name still needs no password. The field appears only when the email is different, so the
form stays short. Both forms also have an hourly limit now, like login has.

**Where:** `authController.js` (`checkPassword`), `routes/auth.js`, `Account.jsx`
**Test:** "changing the email needs the password, changing the name does not"

---

## 13. Notes in the demo kitchen

**What was wrong.** Every guest may open the demo kitchen and sees the orders of all guests. The page says "first names
only", but the free-text note was shown too. People write phone numbers or allergies in such a box.

**Options**
1. Add a warning under the note box.
2. Do not send other people's notes to a guest at all.

**Choice: 2.** What the server does not send cannot leak. A guest still sees the note on their own ticket, so the demo
looks the same to the person who tries it. Real kitchen staff see every note, because they need it.

**Where:** `kitchenController.js` (`mayReadNote`)
**Test:** "a guest in the kitchen reads only their own note"

---

## 14. A search that shows what was searched for

**What was wrong.** Two things. Right after a click on "Payasam" the page said "8 places for Payasam", because it still
held the answer to the last request. And when the right answer came, a restaurant showed only its first four dishes, so
the payasam that was the sixth dish on the menu was not there.

**Options for the second part**
1. Show all dishes of every restaurant in the result. The list gets very long.
2. Keep four dishes, but put the matching ones first.

**Choice: 2.** For the first part the library already has the right field: `data` keeps the last answer while a new one
is loading, `currentData` holds only the answer to the current question.

**Where:** `restaurantController.js`, `Home.jsx`
**Test:** "a search shows the dish that was searched for, even if it is far down the menu"

---

## 15. Tell guests honestly what they lose

**What was wrong.** The account page told guests that their orders will be deleted, and offered an account "if you want
to keep one". After signing up, the cart and the orders were gone, because the new account is a different one. "Log out"
did the same with one tap, and a guest has no password to come back with.

**Options**
1. Move the cart and the orders into the new account. This is the nicest answer, but it is a new feature with its own
   questions. For example, a moved practice order would suddenly count as a real one.
2. Say clearly what happens, and ask once before a guest logs out.

**Choice: 2 for now.** Option 1 is on the list of ideas.

**Where:** `Account.jsx`

---

## 16. A live page must say when it is not live

**What was wrong.** The kitchen board and the order page ask for news every five seconds. When those requests failed,
the page kept the old answer and still said "New orders appear here by themselves". A cook would have missed orders
without knowing it. The "Open the demo kitchen" button also did nothing visible when the server refused it.

**Options**
1. Clear the page when a request fails. Then a short network problem would hide all tickets.
2. Keep the last answer and add one line that it may be old.

**Choice: 2.** The line goes away by itself as soon as a request works again.

**Where:** `Parts.jsx` (`NotLive`), `Kitchen.jsx`, `Order.jsx`

---

## 17. Ordering with the keyboard only

**What was wrong.** Pressing **Add** replaces that button with "− 1 +". Pressing "+" switched the button off for a moment.
In both cases the browser takes the focus away, because the focused button is gone or disabled. Somebody who uses the
keyboard or a screen reader had to find their place again after every press.

**Options**
1. Reload the whole list and leave it to the browser.
2. Keep the buttons usable while a request runs, and move the focus on purpose when a button is replaced.

**Choice: 2.** `aria-disabled` tells a screen reader "not now" but keeps the focus, unlike `disabled`. The code itself
then ignores the press. When a button really disappears, the focus goes to the one that took its place, or to the
heading of the cart.

**Idea to remember:** try a page once without the mouse: Tab, Shift+Tab, Enter. Problems like this show up in a minute.

**Where:** `Dish.jsx`, `Restaurant.jsx`, `Cart.jsx`, `Parts.jsx` (`Dialog`)

---

## 18. Telling a screen reader that the page changed

**What was wrong.** In this kind of website a click swaps the content without loading a new page. People who see it
notice at once. A screen reader stayed silent: after opening a restaurant, after placing an order, and when the order
moved from "Cooking" to "On the way".

**Options**
1. Load real pages again. Simple, but slower at every click.
2. Move the focus to the new content, and write the new title into a hidden line with `role="status"`, which screen
   readers read out.

**Choice: 2.** Every page already set its own title, so one place (`useTitle`) covers all of them. The live order page
sets its title at every step, so the steps are read out too. The whole order page is not marked as live, because then
everything on it would be read again and again.

**Where:** `Layout.jsx` (`Main`), `hooks.js` (`useTitle`), `Home.jsx`

---

## 19. An error message that came too early

**What was wrong.** On the sign-up page the red text "The two passwords are not the same" appeared after the first letter
of the second password, while the person was still typing it correctly. When the passwords really were different,
pressing the button did nothing at all.

**Options**
1. Wait until the person leaves the field, then compare.
2. Remove the check from the browser. The server already makes the same check, and its answer appears after pressing.

**Choice: 2.** Less code, and the page behaves like the two other password forms. Nothing that was typed is lost.

**Where:** `Signup.jsx`

---

## 20. Four small things for people who see less

**What was wrong**
- On a phone, or on a laptop zoomed to 200%, the cart bar at the bottom covered buttons that had the keyboard focus.
- Chosen stars looked paler than the others, and no text said how many were chosen.
- The focus ring on the home page's leaf was yellow on green, with a contrast of 1.87. The rule asks for 3.
- "Your leaf is laid. Add a dish." was white text on green, a little too small for its contrast of 3.5.

**Options**
1. Choose new colours for the leaf and the stars.
2. Keep the design and change only what fails: more room when scrolling, a dark edge and a number for the stars, a white
   ring, and slightly larger bold text.

**Choice: 2.** Contrast is a number that can be worked out, so there is no need to argue about taste. Colour is also
never the only sign now: the form says "Your rating: 4 stars".

**Where:** `restaurant.css`, `leaf.css`, `Restaurant.jsx`

---

## 21. 82 KB for one sign

**What was wrong.** The font is split into parts, and the browser loads a part when a letter from it is needed. The ₹ sign
sits in the part with accented letters. So every visitor loaded 82 KB for this one sign, about a quarter of everything
the home page needs.

**Options**
1. Write "Rs." instead of ₹.
2. Take ₹ from the font of the phone. No extra file, but the sign would look different from the numbers next to it.
3. Cut only the ₹ out of the same font and load that.

**Choice: 3.** The file has 1.7 KB and looks exactly the same. The font's licence (OFL) allows this, and it lies next to
the file. Our security header does not allow fonts written into the CSS, so the file stays separate (`?no-inline`).

**How it was found:** by looking at the list of loaded files in the Network tab, not by guessing.

**Where:** `base.css`, `frontend/src/fonts/`. The file was made with the tool `pyftsubset` from fonttools
(`--unicodes=U+20B9 --flavor=woff2`).

---

## 22. Keep the dish pictures for a day

**What was wrong.** On every visit the browser asked again for each picture, "has this changed?", before showing it. That
is up to 27 questions on the home page, and the answer was always no.

**Options**
1. Keep them for a year, like the files in `/assets`. Those get a new name when they change. The dish pictures keep their
   name, so a redrawn picture would not be seen for a year.
2. Keep them for a day.

**Choice: 2.** A redrawn dish shows up after a day at the latest, and visitors who come back see the pictures at once.

**Where:** `vercel.json`
**Checked after the release:** the live site sends `cache-control: public, max-age=86400` with each dish picture.

---

## 23. A guest's cart is deleted too

**What was wrong.** README and DEPLOY.md say that a guest's data deletes itself after a day. The account and the orders
had a timer in the database (a "TTL index"), but the cart had none, so carts nobody needs would stay for ever.

**Options**
1. A clean-up job that runs every night.
2. The same timer as the account.

**Choice: 2.** MongoDB does the work, and the cart gets the same end time as its owner.

**Where:** `cartModel.js`, `cartController.js`
**Test:** "everything a guest leaves behind has a timer in the database". It reads the real indexes, because a date alone
deletes nothing.

---

## 24. Sample data: all of it or nothing

**What was wrong.** On the first start the server writes a note "demo data added" and then adds eight restaurants one by
one. If something stopped it in between, the note was there but the restaurants were not. Every later start saw the note
and did nothing, so the site stayed half empty.

**Options**
1. Write the note at the end. Then two servers that start together would both add everything.
2. Keep the note first, because it works like a lock, and clean up if something goes wrong.

**Choice: 2.** Only the restaurants from this run are removed, never anything else. If the whole server is killed at
that moment, the clean-up cannot run. DEPLOY.md now says what to do then.

**Where:** `seed.js`
**Test:** "if adding the sample data stops halfway, the next start can do it again"

---

## 25. A preview must not touch the live database

**What was wrong.** Vercel can publish a preview of an unfinished branch. The database address is set for the live site
and for previews, so a preview would have read and changed real orders.

**Options**
1. Remember to change the setting in Vercel. Easy to forget, and nobody sees that it is missing.
2. Let the code choose: on a preview it always uses a separate database called `royalfeast_preview`.

**Choice: 2.** Vercel tells the code where it runs (`VERCEL_ENV`), and the sample data fills the preview database by
itself.

**Where:** `config/env.js` (`databaseName`)
**Test:** "a preview on Vercel uses its own database, not the live one"

---

## 26. Safer versions of the packages we already use

**What was wrong.** `npm audit` listed 19 packages with known security problems, among them Express and axios. Most of
the newer versions were allowed by `package.json` already. Only the lock file still held the old ones.

**Options**
1. `npm audit fix --force`. It also installs new main versions, which may break things.
2. `npm audit fix`. It only takes versions that `package.json` allows.

**Choice: 2.** The list went from 19 to 4, `package.json` did not change, and all tests pass.

**Still open:** the last 4 need a new main version: mongoose 7 to 9 (this also fixes its part `mongodb`), nodemailer 6 to
11 and cloudinary 1 to 2. Do them one at a time, each with its own tests. Emails and photo uploads are not switched on
online, so mongoose comes first.

**Where:** `backend/package-lock.json`

---

## 27. The login cookie and https

**What was wrong.** The login cookie is marked "https only" when the server knows that it runs online. The code asked only
for `NODE_ENV=production`, and nothing in this project sets that. It depended on the hosting to do it silently.

**Options**
1. Write one more step into DEPLOY.md.
2. Also accept `VERCEL`, which the hosting always sets.

**Choice: 2.** A safe default is better than a step that somebody can forget. On `http://localhost` the cookie still
works without https.

**Where:** `config/env.js` (`isProduction`)
**Test:** "online, the login cookie travels only over https"

---

## 28. The picture for shared links

**What was wrong.** `share.png` was made for link previews in WhatsApp or LinkedIn, but the page never mentioned it. So a
shared link showed only text.

**Choice.** Name the picture in `index.html`. It needs the full address, because the other app loads it from outside. If
the site ever moves to another address, change these two lines too.

**Where:** `frontend/index.html`

---

## 29. Instructions that match the code

**What was wrong**
- `frontend/.env.example` described a setting that no code reads.
- Copying the whole example file to the hosting would have set `FRONTEND_URL` to localhost.
- After making an admin, `config.env` still pointed to the live database.

**Choice.** Remove the unused file and write the two warnings where the reader needs them. Instructions are part of the
project: a wrong step costs a new person more time than a missing one.

**Where:** `DEPLOY.md`, `README.md`, `.gitignore`

---

## 30. A limit that a classroom would hit

**What was wrong.** At most 20 guests per hour could come in from one internet address. A college or hostel network looks
like one single address from outside. So when a class opens the link together, the 21st person could not add a dish.
This showed up by accident: the browser checks of this round opened more than 20 guests from one computer.

**Options**
1. No limit. Then a script could create guests without end.
2. A higher limit.

**Choice: 2,** with 100 per hour. A guest account is cheap: it deletes itself after a day and does not touch the stock
any more (see entry 2). Login and sign-up keep their lower limits, because those protect passwords.

**Where:** `routes/auth.js`

---

## The release, 27 December 2026

**How.** `ready-to-ship` went into `main` without a merge commit, because nothing else had changed there. The branch
`hosting` moved to the same commit (`ffd83cb`), and Vercel built the live site from it at 3:53 pm.

**Checked on the live site, right after:** the home page, a menu, the search, adding a dish as a guest, a practice order
with cash, moving that order along in the kitchen, the picture for shared links, and the error list of the server (empty).

**If something breaks:** in Vercel, open **Deployments**, choose the one from commit `0f76443` and press **Instant
Rollback**. That puts the old version back without building it again. The data stays as it is.

**Idea to remember:** a release needs three things ready before it starts: what will be checked, how to go back, and the
exact commit that is live.

---

## Still open

Known, and left out of this round on purpose:

- **Try it for real.** Nobody has used this version on a real phone yet, and card payments were tested with a stand-in
  for Stripe. Use Stripe's own test keys once before card payments are switched on online.
- **Main versions.** mongoose 7 to 9, nodemailer 6 to 11, cloudinary 1 to 2 (entry 26).
- **Two card tabs in the same second.** An older payment page is closed when a new one is opened. If two tabs press
  **Pay** at exactly the same moment, both pages can stay open.
- **Removing a review.** Admins have no button for it. It is a new feature (entry 3).
- **A guest's cart in the new account.** Moving it after signing up would be nice. It is a new feature (entry 15).
- **Tests for the website.** The API has tests. The pages were checked by a script in a real browser, at phone and laptop
  size, but that script is not part of the project.
- **The first visit after a quiet hour** is slower, because the server has to wake up. Keeping the restaurant list for a
  minute at the hosting would hide that, but new dishes would then show up a little later.
- **More than 60 open orders** in one kitchen: the board shows the oldest 60 and does not say that there are more.
