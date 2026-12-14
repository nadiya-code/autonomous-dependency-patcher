const Scan = require("../models/Scan");
const { scanRepo } = require("../services/scanner");
const { createPatch } = require("../services/patcher");

const activeUsers = new Set();

async function runPatchJob(scanId, userId) {
  const set = (fields) => Scan.updateOne({ _id: scanId }, { $set: fields });
  try {
    const scan = await Scan.findById(scanId);
    const patch = await createPatch(userId, scan, (step, extra) => {
      set({ "patchJob.step": step, ...(extra || {}) }).catch(() => {});
    });
    await set({
      patch,
      "patchJob.status": "done",
      "patchJob.step": "Pull request created",
      "patchJob.finishedAt": new Date(),
    });
  } catch (error) {
    console.error("Patch error:", error.message);
    const message =
      error.status === 403 || error.status === 404
        ? "GitHub denied access. Check that the app can write to this repository."
        : error.message;
    const update = {
      "patchJob.status": "failed",
      "patchJob.error": message,
      "patchJob.finishedAt": new Date(),
    };
    if (error.validation) update.patchAttempt = { at: new Date(), validation: error.validation };
    await set(update).catch(() => {});
  } finally {
    activeUsers.delete(String(userId));
  }
}

exports.createScan = async (req, res) => {
  const { fullName } = req.body;
  if (!/^[\w.-]+\/[\w.-]+$/.test(fullName || "")) {
    return res.status(400).json({ message: "Invalid repository name" });
  }

  const scan = await Scan.create({ user: req.user._id, repoFullName: fullName });
  try {
    const result = await scanRepo(req.user._id, fullName);
    scan.set({ ...result, status: "completed" });
  } catch (error) {
    console.error("Scan error:", error.message);
    scan.status = "failed";
    scan.error = error.message;
  }
  await scan.save();
  res.status(201).json(scan);
};

exports.listScans = async (req, res) => {
  const scans = await Scan.find({ user: req.user._id })
    .select("-vulnerabilities")
    .sort("-createdAt")
    .limit(50);
  res.json({ scans });
};

exports.getScan = async (req, res) => {
  try {
    const scan = await Scan.findOne({ _id: req.params.id, user: req.user._id });
    if (!scan) return res.status(404).json({ message: "Scan not found" });
    res.json(scan);
  } catch {
    res.status(404).json({ message: "Scan not found" });
  }
};

exports.createPatch = async (req, res) => {
  const userKey = String(req.user._id);
  try {
    const scan = await Scan.findOne({ _id: req.params.id, user: req.user._id });
    if (!scan) return res.status(404).json({ message: "Scan not found" });
    if (scan.status !== "completed" || scan.vulnCount === 0) {
      return res.status(400).json({ message: "Nothing to patch in this scan" });
    }
    if (scan.patch && scan.patch.prUrl) {
      return res.status(409).json({ message: "A patch PR already exists for this scan" });
    }
    if (activeUsers.has(userKey)) {
      return res.status(429).json({ message: "A patch is already running. Wait for it to finish." });
    }

    activeUsers.add(userKey);
    try {
      await Scan.updateOne(
        { _id: scan._id },
        { $set: { patchJob: { status: "running", step: "Queued", startedAt: new Date() } }, $unset: { patchAttempt: "" } }
      );
    } catch (e) {
      activeUsers.delete(userKey);
      throw e;
    }

    res.status(202).json({ job: { status: "running", step: "Queued" } });
    runPatchJob(scan._id, req.user._id).catch((e) => console.error("Patch job crashed:", e.message));
  } catch (error) {
    console.error("Patch start error:", error.message);
    res.status(500).json({ message: "Could not start the patch" });
  }
};

exports.getPatchStatus = async (req, res) => {
  try {
    const scan = await Scan.findOne({ _id: req.params.id, user: req.user._id }).select("patchJob patch");
    if (!scan) return res.status(404).json({ message: "Scan not found" });
    res.json({ patchJob: scan.patchJob || null, patch: scan.patch || null });
  } catch {
    res.status(404).json({ message: "Scan not found" });
  }
};

