const express = require("express");
const crypto = require("crypto");
const fs = require("fs");
const fsp = require("fs/promises");
const path = require("path");
const { getPending, completeRun } = require("../services/remoteValidation");

const router = express.Router();

const same = (a, b) => {
  const x = Buffer.from(String(a));
  const y = Buffer.from(String(b));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

const guard = (req, res, next) => {
  const entry = getPending(req.params.id);
  if (!entry || entry.done || !same(req.get("x-run-token") || "", entry.token)) {
    return res.status(404).json({ message: "Not found" });
  }
  req.entry = entry;
  next();
};

router.get("/:id/source", guard, (req, res) => {
  if (req.entry.fetched) return res.status(409).json({ message: "Already downloaded" });
  req.entry.fetched = true;
  res.setHeader("Content-Type", "application/gzip");
  fs.createReadStream(req.entry.tgz).on("error", () => res.status(500).end()).pipe(res);
});

router.post("/:id/lock", guard, express.raw({ type: "*/*", limit: "30mb" }), async (req, res) => {
  try {
    if (!Buffer.isBuffer(req.body) || !req.body.length) {
      return res.status(400).json({ message: "Empty upload" });
    }
    const root = path.resolve(req.entry.hostDir);
    const file = path.resolve(root, req.entry.dir, "package-lock.json");
    if (!file.startsWith(root + path.sep)) return res.status(400).json({ message: "Bad path" });
    await fsp.writeFile(file, req.body);
    res.json({ ok: true });
  } catch {
    res.status(500).json({ message: "Could not save lockfile" });
  }
});

router.post("/:id/result", guard, (req, res) => {
  completeRun(req.entry, req.body || {});
  res.json({ ok: true });
});

module.exports = router;
