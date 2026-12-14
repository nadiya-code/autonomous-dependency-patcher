const express = require("express");
const {
  register, login, getMe, updateProfile, changePassword,
  forgotPassword, resetPassword, googleLogin,
} = require("../controllers/authController");
const auth = require("../middleware/auth");
const { authLimiter } = require("../middleware/limits");

const router = express.Router();

router.post("/register", authLimiter, register);
router.post("/login", authLimiter, login);
router.post("/google", authLimiter, googleLogin);
router.post("/forgot-password", authLimiter, forgotPassword);
router.post("/reset-password", authLimiter, resetPassword);
router.get("/me", auth, getMe);
router.patch("/profile", auth, updateProfile);
router.patch("/ai-settings", auth, require("../controllers/authController").updateAiSetting);
router.patch("/password", auth, authLimiter, changePassword);

module.exports = router;

