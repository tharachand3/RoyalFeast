const router = require("express").Router();
const { protect } = require("../controllers/authController");
const limitTo = require("../middlewares/rateLimit");
const orders = require("../controllers/orderController");

router.use(protect);
router.post("/checkout", limitTo(60, 60), orders.checkout);
router.post("/confirm", orders.confirmPayment);
router.get("/me/myOrders", orders.myOrders);
router.get("/:id", orders.getSingleOrder);

module.exports = router;
