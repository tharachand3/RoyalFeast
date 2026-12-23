const router = require("express").Router();
const { protect } = require("../controllers/authController");
const { authorizeRoles } = require("../middlewares/authorizeRoles");
const kitchen = require("../controllers/kitchenController");

router.use(protect, authorizeRoles("restaurant-owner", "admin"));
router.get("/orders", kitchen.activeOrders);
router.patch("/orders/:id/next", kitchen.moveToNextStep);

module.exports = router;
