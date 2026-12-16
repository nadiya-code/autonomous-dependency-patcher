const crypto = require("crypto");
const mongoose = require("mongoose");
const Entry = require("../models/Entry");
const PageContent = require("../models/PageContent");
const Submission = require("../models/Submission");
const Media = require("../models/Media");
const User = require("../models/User");
const { ENTRY_TYPES, PAGES, PERMS, PERM_LABELS, ValidationError, cleanData, mergeDefaults, own } = require("../services/cmsConfig");

const can = (u, perm) => !!u && (u.isOwner || (u.isPlatformAdmin && (u.cmsPermissions || []).includes(perm)));
const KIND_PERM = { application: "careers", contact: "enquiries" };
const KIND_LABEL = { application: "Job applications", contact: "Contact enquiries" };
const STATUSES = ["new", "read", "shortlisted", "rejected", "archived"];
const slugify = (s) => String(s).toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 60) || "post";
const clampOrder = (x) => Math.max(-1000, Math.min(1000, Math.round(Number(x) || 0)));
const fail = (res, e) => {
  if (e instanceof ValidationError) return res.status(400).json({ message: e.message });
  console.error("CMS error:", e.message);
  return res.status(500).json({ message: "Server error" });
};
const notFound = (res) => res.status(404).json({ message: "Not found" });

exports.typeGuard = (req, res, next) => {
  if (!own(ENTRY_TYPES, req.params.type)) return notFound(res);
  const cfg = ENTRY_TYPES[req.params.type];
  if (!can(req.user, cfg.perm)) return res.status(403).json({ message: "You do not have permission for this content" });
  req.cfg = cfg;
  next();
};

exports.pageGuard = (req, res, next) => {
  if (!own(PAGES, req.params.slug)) return notFound(res);
  const cfg = PAGES[req.params.slug];
  if (!can(req.user, cfg.perm)) return res.status(403).json({ message: "You do not have permission for this page" });
  req.cfg = cfg;
  next();
};

exports.getSchema = (req, res) => {
  const types = {};
  const pages = {};
  for (const [k, c] of Object.entries(ENTRY_TYPES)) {
    if (can(req.user, c.perm)) types[k] = { label: c.label, titleField: c.titleField, fields: c.fields };
  }
  for (const [k, c] of Object.entries(PAGES)) {
    if (can(req.user, c.perm)) pages[k] = { label: c.label, fields: c.fields };
  }
  const submissions = {};
  for (const [k, perm] of Object.entries(KIND_PERM)) if (can(req.user, perm)) submissions[k] = KIND_LABEL[k];
  res.json({ types, pages, submissions, isOwner: !!req.user.isOwner });
};

exports.getPage = async (req, res) => {
  try {
    const doc = await PageContent.findOne({ slug: req.params.slug }).lean();
    res.json({ page: mergeDefaults(req.params.slug, doc && doc.data) });
  } catch (e) { fail(res, e); }
};

exports.putPage = async (req, res) => {
  try {
    const data = cleanData(req.cfg.fields, req.body.data);
    await PageContent.findOneAndUpdate(
      { slug: req.params.slug },
      { $set: { data, updatedBy: req.user._id } },
      { upsert: true, returnDocument: "after", setDefaultsOnInsert: true }
    );
    res.json({ ok: true });
  } catch (e) { fail(res, e); }
};

const shape = (r) => ({ id: r._id, slug: r.slug, published: r.published, order: r.order, updatedAt: r.updatedAt, data: r.data });

exports.listEntries = async (req, res) => {
  try {
    const rows = await Entry.find({ type: req.params.type }).sort("order -createdAt").limit(500).lean();
    res.json({ items: rows.map(shape) });
  } catch (e) { fail(res, e); }
};

exports.createEntry = async (req, res) => {
  try {
    const type = req.params.type;
    if ((await Entry.countDocuments({ type })) >= 500) {
      return res.status(400).json({ message: "Limit of 500 items reached for this section" });
    }
    const data = cleanData(req.cfg.fields, req.body.data);
    const entry = await Entry.create({
      type, data,
      slug: type === "post" ? `${slugify(data.title)}-${crypto.randomBytes(3).toString("hex")}` : undefined,
      published: req.body.published === true,
      order: clampOrder(req.body.order),
      updatedBy: req.user._id,
    });
    res.status(201).json({ item: shape(entry) });
  } catch (e) { fail(res, e); }
};

exports.updateEntry = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return notFound(res);
    const entry = await Entry.findOne({ _id: req.params.id, type: req.params.type });
    if (!entry) return notFound(res);
    if (req.body.data !== undefined) {
      entry.data = cleanData(req.cfg.fields, req.body.data);
      entry.markModified("data");
    }
    if (typeof req.body.published === "boolean") entry.published = req.body.published;
    if (req.body.order !== undefined) entry.order = clampOrder(req.body.order);
    entry.updatedBy = req.user._id;
    await entry.save();
    res.json({ item: shape(entry) });
  } catch (e) { fail(res, e); }
};

exports.deleteEntry = async (req, res) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id)) return notFound(res);
    const r = await Entry.deleteOne({ _id: req.params.id, type: req.params.type });
    if (!r.deletedCount) return notFound(res);
    res.json({ ok: true });
  } catch (e) { fail(res, e); }
};

const sniff = (b) => {
  if (b.length < 12) return null;
  if (b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return "image/png";
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return "image/jpeg";
  if (b.toString("ascii", 0, 4) === "RIFF" && b.toString("ascii", 8, 12) === "WEBP") return "image/webp";
  if (b.toString("ascii", 0, 4) === "GIF8") return "image/gif";
  return null;
};

exports.uploadMedia = async (req, res) => {
  try {
    if (!can(req.user, "content") && !can(req.user, "careers")) {
      return res.status(403).json({ message: "You do not have permission to upload" });
    }
    if (!Buffer.isBuffer(req.body) || !req.body.length) {
      return res.status(400).json({ message: "Upload a PNG, JPEG, WebP or GIF image up to 1.5 MB" });
    }
    const mime = sniff(req.body);
    if (!mime) return res.status(400).json({ message: "That file is not a supported image" });
    if ((await Media.countDocuments()) >= 300) return res.status(400).json({ message: "Media limit reached" });
    const m = await Media.create({ mime, data: req.body, size: req.body.length, createdBy: req.user._id });
    res.status(201).json({ value: `media:${m._id}` });
  } catch (e) { fail(res, e); }
};

exports.listSubmissions = async (req, res) => {
  try {
    const kind = req.query.kind;
    if (!own(KIND_PERM, kind)) return res.status(400).json({ message: "Unknown inbox" });
    if (!can(req.user, KIND_PERM[kind])) return res.status(403).json({ message: "You do not have permission for this inbox" });
    const rows = await Submission.find({ kind }).sort("-createdAt").limit(200).lean();
    res.json({ items: rows.map((r) => ({ id: r._id, status: r.status, jobTitle: r.jobTitle, createdAt: r.createdAt, data: r.data })) });
  } catch (e) { fail(res, e); }
};

const loadSubmission = async (req, res) => {
  if (!mongoose.isValidObjectId(req.params.id)) { notFound(res); return null; }
  const s = await Submission.findById(req.params.id);
  if (!s) { notFound(res); return null; }
  if (!can(req.user, KIND_PERM[s.kind])) { res.status(403).json({ message: "You do not have permission" }); return null; }
  return s;
};

exports.updateSubmission = async (req, res) => {
  try {
    if (!STATUSES.includes(req.body.status)) return res.status(400).json({ message: "Invalid status" });
    const s = await loadSubmission(req, res);
    if (!s) return;
    s.status = req.body.status;
    await s.save();
    res.json({ ok: true });
  } catch (e) { fail(res, e); }
};

exports.deleteSubmission = async (req, res) => {
  try {
    const s = await loadSubmission(req, res);
    if (!s) return;
    await s.deleteOne();
    res.json({ ok: true });
  } catch (e) { fail(res, e); }
};

exports.getAccess = async (req, res) => {
  try {
    const admins = await User.find({ isPlatformAdmin: true, isOwner: { $ne: true } }).select("name email cmsPermissions").lean();
    res.json({
      perms: PERMS.map((p) => ({ key: p, label: PERM_LABELS[p] })),
      admins: admins.map((a) => ({ id: a._id, name: a.name, email: a.email, permissions: a.cmsPermissions || [] })),
    });
  } catch (e) { fail(res, e); }
};

exports.setAccess = async (req, res) => {
  try {
    const list = req.body.permissions;
    if (!Array.isArray(list) || list.some((p) => !PERMS.includes(p))) {
      return res.status(400).json({ message: "Invalid permissions" });
    }
    if (!mongoose.isValidObjectId(req.params.id)) return notFound(res);
    const target = await User.findById(req.params.id);
    if (!target || !target.isPlatformAdmin || target.isOwner) {
      return res.status(400).json({ message: "Permissions can only be set for admins" });
    }
    await User.updateOne({ _id: target._id }, { $set: { cmsPermissions: [...new Set(list)] } });
    res.json({ ok: true });
  } catch (e) { fail(res, e); }
};
