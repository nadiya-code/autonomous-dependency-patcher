const express = require("express");
const crypto = require("crypto");
const { runDueScans } = require("../services/scheduler");

const router = express.Router();

const same = (a, b) => {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

router.post("/run", (req, res) => {
  const secret = process.env.CRON_SECRET || "";
  if (secret.length < 24 || !same(req.get("x-cron-secret") || "", secret)) {
    return res.status(404).json({ message: "Not found" });
  }
  res.status(202).json({ accepted: true });
  runDueScans().catch((e) => console.error("Scheduler error:", e.message));
});

module.exports = router;
