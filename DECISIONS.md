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

*More about this entry follows after the release.*

---

## 3. Who can write a review

**What was wrong.** The site promises guests that everything they do is deleted after a day. That was not true for
reviews. They are stored inside the restaurant, not in the guest's account, so they stayed and kept counting.

**Options**
1. Delete a guest's review after a day too. MongoDB can delete whole documents by a timer, but not one entry inside a
   list. We would have to clean the list and work out the stars again ourselves.
2. Ask for an account before writing a review.

**Choice: 2.** A review is something public that stays, so it should come from an account that stays. The rule is checked
on the server. The website only hides the form, because hiding a button protects nothing.

**What it costs:** a visitor who only looks around cannot try the review form.

**Where:** `restaurantController.js`, `Restaurant.jsx`
**Test:** "a guest cannot leave a review, because reviews stay for good"
