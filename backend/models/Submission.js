const mongoose = require("mongoose");
const schema = new mongoose.Schema(
  {
    kind: { type: String, enum: ["contact", "application"], required: true, index: true },
    data: { type: mongoose.Schema.Types.Mixed, default: {} },
    jobId: { type: mongoose.Schema.Types.ObjectId },
    jobTitle: String,
    status: { type: String, enum: ["new", "read", "shortlisted", "rejected", "archived"], default: "new" },
  },
  { timestamps: true }
);
module.exports = mongoose.model("Submission", schema);
