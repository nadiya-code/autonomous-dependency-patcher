const express = require("express");
const { getSettings, updateSettings } = require("../controllers/autoScanController");
const auth = require("../middleware/auth");

const router = express.Router();

router.get("/", auth, getSettings);
router.put("/", auth, updateSettings);

module.exports = router;
