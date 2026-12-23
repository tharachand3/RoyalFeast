const router = require("express").Router();
const { protect } = require("../controllers/authController");
const { authorizeRoles } = require("../middlewares/authorizeRoles");
const kitchen = require("../controllers/kitchenController");

// Cooks and admins work here. Guests may come in too, so that a visitor can try
// both sides of the demo. They only ever see the orders of other guests.
const kitchenStaff = (req, res, next) =>
  req.user.isGuest ? next() : authorizeRoles("restaurant-owner", "admin")(req, res, next);

router.use(protect, kitchenStaff);
router.get("/orders", kitchen.activeOrders);
router.patch("/orders/:id/next", kitchen.moveToNextStep);

module.exports = router;
