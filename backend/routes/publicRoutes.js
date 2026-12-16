const express = require("express");
const rateLimit = require("express-rate-limit");
const p = require("../controllers/publicController");

const router = express.Router();

const formLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 8,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many submissions. Please try again later." },
});

router.get("/page/:slug", p.getPage);
router.get("/entries/:type", p.listEntries);
router.get("/post/:slug", p.getPost);
router.get("/media/:id", p.serveMedia);
router.post("/contact", formLimiter, p.submitContact);
router.post("/applications", formLimiter, p.submitApplication);

module.exports = router;
