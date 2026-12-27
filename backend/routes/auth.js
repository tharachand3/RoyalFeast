const router = require("express").Router();
const auth = require("../controllers/authController");
const limitTo = require("../middlewares/rateLimit");

router.post("/signup", limitTo(20, 60), auth.signup);
router.post("/login", limitTo(15, 15), auth.login);
// Higher than the others: a whole class may open the site from one college network.
router.post("/guest", limitTo(100, 60), auth.guestLogin);
router.get("/session", auth.session);
router.post("/logout", auth.logout);
router.post("/forgetPassword", limitTo(5, 60), auth.forgotPassword);
router.patch("/resetPassword/:token", limitTo(10, 60), auth.resetPassword);

router.get("/me", auth.protect, auth.getUserProfile);
router.put("/me/update", limitTo(30, 60), auth.protect, auth.updateProfile);
router.put("/password/update", limitTo(15, 15), auth.protect, auth.updatePassword);

module.exports = router;
