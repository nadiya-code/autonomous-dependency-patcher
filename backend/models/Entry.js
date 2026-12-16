const mongoose = require("mongoose");
const schema = new mongoose.Schema(
  {
    type: { type: String, required: true, index: true },
    slug: { type: String, index: true },
    data: { type: mongoose.Schema.Types.Mixed, default: {} },
    published: { type: Boolean, default: false },
    order: { type: Number, default: 0 },
    updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);
module.exports = mongoose.model("Entry", schema);
