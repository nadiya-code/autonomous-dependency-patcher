const mongoose = require("mongoose");

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: function () { return !this.googleId; }, minlength: 8 },
    role: { type: String, enum: ["admin", "member"], default: "admin" },
    githubLogin: { type: String }, autoScan: { frequency: { type: String, enum: ["off", "daily", "weekly"], default: "off" }, repos: [{ fullName: String, lastRunAt: Date, _id: false }] }, aiMigrationEnabled: { type: Boolean, default: false }, githubInstallationId: { type: Number }, isPlatformAdmin: { type: Boolean, default: false }, googleId: { type: String, unique: true, sparse: true }, resetTokenHash: { type: String, select: false }, resetTokenExpires: { type: Date, select: false }, isOwner: { type: Boolean, default: false }, cmsPermissions: [{ type: String, enum: ["content", "careers", "enquiries"] }], canManageAdmins: { type: Boolean, default: false }, disabled: { type: Boolean, default: false },
    githubToken: { type: String, select: false },
  },
  { timestamps: true }
);

module.exports = mongoose.model("User", userSchema);








