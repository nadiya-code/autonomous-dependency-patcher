require("dotenv").config();
const mongoose = require("mongoose");
const Entry = require("../models/Entry");
const { ENTRY_TYPES, cleanData } = require("../services/cmsConfig");

const seed = {
  service: [
    { title: "Vulnerability scanning", summary: "Find vulnerable npm dependencies across your repositories.", details: "Reads every package.json and lockfile, monorepos included, and checks each dependency against the OSV advisory database. Shows severity, the installed version and the version that fixes it.", features: ["Direct and transitive dependencies", "Severity breakdown", "Links to the original advisory"] },
    { title: "Smart patching", summary: "The smallest fixed version for every advisory.", details: "Direct dependencies are bumped and transitive ones are pinned with overrides. Major version bumps are flagged so you can review them carefully.", features: ["Minimal version changes", "Lockfile regenerated", "Major bumps flagged"] },
    { title: "Sandbox validation", summary: "Prove the patch works before a pull request exists.", details: "Install, tests and build run in an isolated environment. If anything fails, no pull request is opened and you see the failure log.", features: ["Runs your own tests and build", "No PR when validation fails"] },
    { title: "Reviewable pull requests", summary: "Normal pull requests with a validation report.", details: "Every patch opens as a regular pull request with a table of changes and results. Status is tracked live in your dashboard. Nothing is merged automatically.", features: ["Open, merged and closed status", "You decide what gets merged"] },
    { title: "Organization plan", summary: "Planned pricing for engineering organizations. Billing is not live yet.", details: "", price: "$1,500 / month (planned)", features: ["Unlimited connected repositories", "Scanning, patching and validation", "Dashboard across all repositories"] },
  ],
  faq: [
    { question: "Will it change my main branch directly?", answer: "No. Every patch goes to a new branch and opens a pull request. You review it and decide whether to merge.", category: "Product" },
    { question: "What if a patch breaks my tests?", answer: "We run install, tests and build in a sandbox first. If any step fails, we do not open a pull request and show you the failure log instead.", category: "Product" },
    { question: "Which ecosystems are supported?", answer: "Today npm (package.json and package-lock.json), including monorepos. Other ecosystems are on the roadmap.", category: "Product" },
    { question: "Do you store my source code?", answer: "Repositories are downloaded to a temporary folder for validation and deleted right after the run.", category: "Security" },
    { question: "Can I choose which repositories you access?", answer: "Yes. You install the GitHub App on selected repositories only, and you can change that at any time in GitHub settings.", category: "Security" },
  ],
};

(async () => {
  await mongoose.connect(process.env.MONGO_URI);
  for (const [type, items] of Object.entries(seed)) {
    if (await Entry.countDocuments({ type })) { console.log(type, "already has content, skipped"); continue; }
    for (const [i, d] of items.entries()) {
      await Entry.create({ type, data: cleanData(ENTRY_TYPES[type].fields, d), published: true, order: i });
    }
    console.log(type, "added", items.length);
  }
  process.exit(0);
})().catch((e) => { console.error(e.message); process.exit(1); });
