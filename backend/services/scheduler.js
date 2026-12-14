const User = require("../models/User");
const Scan = require("../models/Scan");
const { scanRepo } = require("./scanner");

const EVERY = { daily: 24 * 60 * 60 * 1000, weekly: 7 * 24 * 60 * 60 * 1000 };
const GRACE = 5 * 60 * 1000;
let running = false;

const key = (v) => `${v.packageName}@${v.installedVersion}:${v.vulnerabilityId}`;

async function scanOne(user, fullName) {
  const prev = await Scan.findOne({ user: user._id, repoFullName: fullName, status: "completed" })
    .sort("-createdAt")
    .select("vulnerabilities");
  const scan = await Scan.create({ user: user._id, repoFullName: fullName, trigger: "scheduled" });
  try {
    const result = await scanRepo(user._id, fullName);
    let newVulnCount = 0;
    if (prev) {
      const seen = new Set(prev.vulnerabilities.map(key));
      newVulnCount = result.vulnerabilities.filter((v) => !seen.has(key(v))).length;
    }
    scan.set({ ...result, status: "completed", newVulnCount });
  } catch (e) {
    console.error("Scheduled scan error:", fullName, e.message);
    scan.status = "failed";
    scan.error = e.message;
  }
  await scan.save();
}

exports.runDueScans = async ({ limit = 5 } = {}) => {
  if (running) return { skipped: true };
  running = true;
  let done = 0;
  try {
    const users = await User.find({
      "autoScan.frequency": { $in: ["daily", "weekly"] },
      githubInstallationId: { $exists: true },
      disabled: { $ne: true },
    }).select("autoScan githubInstallationId");

    for (const u of users) {
      const every = EVERY[u.autoScan.frequency];
      for (const r of u.autoScan.repos) {
        if (done >= limit) return { done, more: true };
        if (r.lastRunAt && Date.now() - r.lastRunAt.getTime() < every - GRACE) continue;
        const claim = await User.updateOne(
          { _id: u._id, "autoScan.repos": { $elemMatch: { fullName: r.fullName, lastRunAt: r.lastRunAt || null } } },
          { $set: { "autoScan.repos.$.lastRunAt": new Date() } }
        );
        if (!claim.modifiedCount) continue;
        await scanOne(u, r.fullName);
        done++;
      }
    }
    return { done, more: false };
  } finally {
    running = false;
  }
};
