const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const User = require("../models/User");

const createToken = (id) =>
  jwt.sign({ id }, process.env.JWT_SECRET, { expiresIn: "7d" });

const publicUser = (u) => ({
  id: u._id,
  name: u.name,
  email: u.email,
  role: u.role,
  isPlatformAdmin: !!u.isPlatformAdmin,
  aiMigrationEnabled: !!u.aiMigrationEnabled,
  githubInstallationId: u.githubInstallationId,
  githubLogin: u.githubLogin,
  isOwner: !!u.isOwner,
  canManageAdmins: !!u.canManageAdmins,
});

exports.register = async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ message: "All fields are required" });
    }
    if (password.length < 8) {
      return res.status(400).json({ message: "Password must be at least 8 characters" });
    }

    const exists = await User.findOne({ email: email.toLowerCase() });
    if (exists) {
      return res.status(409).json({ message: "Email already registered" });
    }

    const hashed = await bcrypt.hash(password, 10);
    const user = await User.create({ name, email, password: hashed });

    res.status(201).json({ token: createToken(user._id), user: publicUser(user) });
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};

exports.login = async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email: (email || "").toLowerCase() });
    const valid = user && user.password && (await bcrypt.compare(password || "", user.password));

    if (!valid) {
      return res.status(401).json({ message: "Invalid email or password" });
    }
    if (user.disabled) {
      return res.status(403).json({ message: "This account has been disabled." });
    }

    res.json({ token: createToken(user._id), user: publicUser(user) });
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};

exports.getMe = async (req, res) => {
  res.json({ user: { ...req.user.toObject(), aiAvailable: Boolean(process.env.ANTHROPIC_API_KEY) && process.env.AI_MIGRATION_ENABLED !== "false" } });
};



exports.updateProfile = async (req, res) => {
  try {
    const name = String(req.body.name || "").trim();
    if (name.length < 2 || name.length > 80) {
      return res.status(400).json({ message: "Name must be 2 to 80 characters" });
    }
    const user = await User.findByIdAndUpdate(req.user._id, { name }, { new: true }).select("-password");
    res.json({ user });
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};

exports.changePassword = async (req, res) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ message: "Both passwords are required" });
    }
    if (newPassword.length < 8 || newPassword.length > 72) {
      return res.status(400).json({ message: "New password must be 8 to 72 characters" });
    }
    const user = await User.findById(req.user._id);
    const ok = user.password ? await bcrypt.compare(currentPassword, user.password) : false;
    if (!ok) {
      return res.status(400).json({ message: "Current password is incorrect" });
    }
    const hashed = await bcrypt.hash(newPassword, 10);
    await User.updateOne({ _id: user._id }, { $set: { password: hashed } });
    res.json({ ok: true });
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};



const crypto = require("crypto");
const { sendResetEmail } = require("../services/mailer");

const sha256 = (s) => crypto.createHash("sha256").update(s).digest("hex");

exports.forgotPassword = async (req, res) => {
  try {
    const email = String(req.body.email || "").toLowerCase().trim();
    if (!email) return res.status(400).json({ message: "Email is required" });

    const user = await User.findOne({ email });
    if (user && !user.disabled) {
      const token = crypto.randomBytes(32).toString("hex");
      await User.updateOne(
        { _id: user._id },
        { $set: { resetTokenHash: sha256(token), resetTokenExpires: new Date(Date.now() + 30 * 60 * 1000) } }
      );
      const link = `${process.env.FRONTEND_URL}/reset-password?token=${token}`;
      sendResetEmail(user.email, link).catch((e) => console.error("Reset email failed:", e.message));
    }
    res.json({ message: "If an account exists for that email, a reset link has been sent." });
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};

exports.resetPassword = async (req, res) => {
  try {
    const { token, password } = req.body;
    if (typeof token !== "string" || typeof password !== "string") {
      return res.status(400).json({ message: "Token and password are required" });
    }
    if (password.length < 8 || password.length > 72) {
      return res.status(400).json({ message: "Password must be 8 to 72 characters" });
    }
    const user = await User.findOne({
      resetTokenHash: sha256(token),
      resetTokenExpires: { $gt: new Date() },
    });
    if (!user || user.disabled) {
      return res.status(400).json({ message: "This reset link is invalid or has expired" });
    }
    const hashed = await bcrypt.hash(password, 10);
    await User.updateOne(
      { _id: user._id },
      { $set: { password: hashed }, $unset: { resetTokenHash: "", resetTokenExpires: "" } }
    );
    res.json({ ok: true });
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};

exports.googleLogin = async (req, res) => {
  try {
    const clientId = process.env.GOOGLE_CLIENT_ID;
    if (!clientId) return res.status(503).json({ message: "Google sign-in is not configured" });

    const { credential } = req.body;
    if (typeof credential !== "string" || !credential) {
      return res.status(400).json({ message: "Missing Google credential" });
    }

    const { OAuth2Client } = require("google-auth-library");
    const ticket = await new OAuth2Client(clientId).verifyIdToken({ idToken: credential, audience: clientId });
    const p = ticket.getPayload();
    if (!p || !p.email || !p.email_verified) {
      return res.status(401).json({ message: "Your Google email is not verified" });
    }

    const email = p.email.toLowerCase();
    let user = await User.findOne({ $or: [{ googleId: p.sub }, { email }] });

    if (!user) {
      user = await User.create({ name: p.name || email.split("@")[0], email, googleId: p.sub });
    } else {
      if (user.disabled) return res.status(403).json({ message: "This account has been disabled." });
      if (user.googleId && user.googleId !== p.sub) {
        return res.status(403).json({ message: "This email is linked to a different Google account" });
      }
      if (!user.googleId) {
        await User.updateOne({ _id: user._id }, { $set: { googleId: p.sub }, $unset: { password: "" } });
        user = await User.findById(user._id);
      }
    }

    res.json({ token: createToken(user._id), user: publicUser(user) });
  } catch (error) {
    console.error("Google login error:", error.message);
    res.status(401).json({ message: "Google sign-in failed. Please try again." });
  }
};


exports.updateAiSetting = async (req, res) => {
  try {
    const { enabled } = req.body;
    if (typeof enabled !== "boolean") {
      return res.status(400).json({ message: "enabled must be true or false" });
    }
    await User.updateOne({ _id: req.user._id }, { $set: { aiMigrationEnabled: enabled } });
    res.json({ ok: true, aiMigrationEnabled: enabled });
  } catch (error) {
    res.status(500).json({ message: "Server error" });
  }
};
