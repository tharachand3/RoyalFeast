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
