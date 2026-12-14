const User = require("../models/User");

const MAX_REPOS = 10;
const NAME = /^[\w.-]+\/[\w.-]+$/;

exports.getSettings = async (req, res) => {
  const u = await User.findById(req.user._id).select("autoScan").lean();
  const a = (u && u.autoScan) || {};
  res.json({
    frequency: a.frequency || "off",
    repos: (a.repos || []).map((r) => ({ fullName: r.fullName, lastRunAt: r.lastRunAt || null })),
    max: MAX_REPOS,
  });
};

exports.updateSettings = async (req, res) => {
  try {
    const { frequency, repos } = req.body;
    if (!["off", "daily", "weekly"].includes(frequency)) {
      return res.status(400).json({ message: "Frequency must be off, daily or weekly" });
    }
    if (!Array.isArray(repos)) return res.status(400).json({ message: "repos must be a list" });
    const names = [...new Set(repos.map(String))];
    if (names.length > MAX_REPOS) {
      return res.status(400).json({ message: `You can schedule up to ${MAX_REPOS} repositories` });
    }
    if (names.some((n) => n.length > 140 || !NAME.test(n))) {
      return res.status(400).json({ message: "Invalid repository name" });
    }
    const u = await User.findById(req.user._id).select("autoScan githubInstallationId").lean();
    if (frequency !== "off" && !u.githubInstallationId) {
      return res.status(400).json({ message: "Connect GitHub first" });
    }
    const old = new Map(((u.autoScan && u.autoScan.repos) || []).map((r) => [r.fullName, r.lastRunAt]));
    const next = names.map((n) => ({ fullName: n, lastRunAt: old.get(n) || null }));
    await User.updateOne({ _id: u._id }, { $set: { "autoScan.frequency": frequency, "autoScan.repos": next } });
    res.json({ ok: true });
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};
