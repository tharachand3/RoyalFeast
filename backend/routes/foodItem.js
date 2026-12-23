const router = require("express").Router();
const { protect } = require("../controllers/authController");
const { authorizeRoles } = require("../middlewares/authorizeRoles");
const dishes = require("../controllers/foodItemController");

const adminOnly = [protect, authorizeRoles("admin")];

router
  .route("/item/:foodId")
  .get(dishes.getFoodItem)
  .patch(adminOnly, dishes.updateFoodItem)
  .delete(adminOnly, dishes.deleteFoodItem);

module.exports = router;
