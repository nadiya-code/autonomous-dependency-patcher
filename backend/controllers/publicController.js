const mongoose = require("mongoose");
const Entry = require("../models/Entry");
const PageContent = require("../models/PageContent");
const Submission = require("../models/Submission");
const Media = require("../models/Media");
const { ENTRY_TYPES, PAGES, ValidationError, f, cleanData, mergeDefaults, own } = require("../services/cmsConfig");

const CONTACT = {
  name: f.string("Name", 120, { required: true }),
  email: f.email("Email", { required: true }),
  subject: f.string("Subject", 150),
  message: f.text("Message", 3000, { required: true }),
};
const APPLICATION = {
  name: f.string("Name", 120, { required: true }),
  email: f.email("Email", { required: true }),
  phone: f.string("Phone", 40),
  linkedin: f.url("LinkedIn link"),
  portfolio: f.url("Portfolio or resume link"),
  note: f.text("Message", 2000),
};

const fail = (res, e) => {
  if (e instanceof ValidationError) return res.status(400).json({ message: e.message });
  console.error("Public API error:", e.message);
  return res.status(500).json({ message: "Server error" });
};

const shape = (r, withBody = true) => {
  const { body, ...rest } = r.data || {};
  return { id: r._id, slug: r.slug, createdAt: r.createdAt, ...(withBody ? { body, ...rest } : rest) };
};

exports.getPage = async (req, res) => {
  try {
    if (!own(PAGES, req.params.slug)) return res.status(404).json({ message: "Not found" });
    const doc = await PageContent.findOne({ slug: req.params.slug }).lean();
    res.set("Cache-Control", "no-store");
    res.json({ page: mergeDefaults(req.params.slug, doc && doc.data) });
  } catch (e) { fail(res, e); }
};

exports.listEntries = async (req, res) => {
  try {
    const type = req.params.type;
    if (!own(ENTRY_TYPES, type)) return res.status(404).json({ message: "Not found" });
    const rows = await Entry.find({ type, published: true }).sort("order -createdAt").limit(200).lean();
    res.set("Cache-Control", "no-store");
    res.json({ items: rows.map((r) => shape(r, type !== "post")) });
  } catch (e) { fail(res, e); }
};

exports.getPost = async (req, res) => {
  try {
    const row = await Entry.findOne({ type: "post", slug: String(req.params.slug), published: true }).lean();
    if (!row) return res.status(404).json({ message: "Not found" });
    res.set("Cache-Control", "no-store");
    res.json({ item: shape(row) });
  } catch (e) { fail(res, e); }
};

exports.serveMedia = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return res.status(404).end();
    const m = await Media.findById(req.params.id);
    if (!m) return res.status(404).end();
    res.set({
      "Content-Type": m.mime,
      "Content-Length": String(m.data.length),
      "X-Content-Type-Options": "nosniff",
      "Cross-Origin-Resource-Policy": "cross-origin",
      "Cache-Control": "public, max-age=86400",
    });
    res.send(m.data);
  } catch {
    res.status(404).end();
  }
};

exports.submitContact = async (req, res) => {
  try {
    if (req.body && req.body.website) return res.json({ ok: true });
    const data = cleanData(CONTACT, req.body);
    await Submission.create({ kind: "contact", data });
    res.status(201).json({ ok: true });
  } catch (e) { fail(res, e); }
};

exports.submitApplication = async (req, res) => {
  try {
    if (req.body && req.body.website) return res.json({ ok: true });
    const jobId = req.body && req.body.jobId;
    if (!mongoose.isValidObjectId(jobId)) return res.status(400).json({ message: "Choose a job to apply for" });
    const job = await Entry.findOne({ _id: jobId, type: "job", published: true }).lean();
    if (!job) return res.status(400).json({ message: "This job is no longer open" });
    const data = cleanData(APPLICATION, req.body);
    await Submission.create({ kind: "application", data, jobId: job._id, jobTitle: job.data.title });
    res.status(201).json({ ok: true });
  } catch (e) { fail(res, e); }
};
