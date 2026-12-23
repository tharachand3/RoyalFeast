const router = require("express").Router();
const { protect } = require("../controllers/authController");
const { authorizeRoles } = require("../middlewares/authorizeRoles");
const limitTo = require("../middlewares/rateLimit");
const restaurants = require("../controllers/restaurantController");
const menus = require("../controllers/menuController");

const adminOnly = [protect, authorizeRoles("admin")];

router.get("/", restaurants.getAllRestaurants);
router.post("/", adminOnly, restaurants.createRestaurant);
router.get("/:storeId", restaurants.getRestaurant);
router.delete("/:storeId", adminOnly, restaurants.deleteRestaurant);
router.post("/:storeId/reviews", protect, limitTo(10, 60), restaurants.addReview);

router.get("/:storeId/menus", menus.getMenu);
router.post("/:storeId/menus", adminOnly, menus.addCategory);
router.delete("/:storeId/menus/:categoryId", adminOnly, menus.deleteCategory);
router.post("/:storeId/menus/:categoryId/items", adminOnly, menus.addDish);

module.exports = router;
