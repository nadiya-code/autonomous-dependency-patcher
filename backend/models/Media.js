const mongoose = require("mongoose");
const schema = new mongoose.Schema(
  {
    mime: { type: String, required: true },
    data: { type: Buffer, required: true },
    size: Number,
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);
module.exports = mongoose.model("Media", schema);
