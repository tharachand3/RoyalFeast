const router = require("express").Router();
const { protect } = require("../controllers/authController");
const { authorizeRoles } = require("../middlewares/authorizeRoles");
const limitTo = require("../middlewares/rateLimit");
const { generateFoodAI } = require("../controllers/ai.controller");

router.post("/generate-food-ai", protect, authorizeRoles("admin"), limitTo(30, 60), generateFoodAI);

module.exports = router;
