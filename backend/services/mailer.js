const nodemailer = require("nodemailer");

let transporter;
const configured = () => process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS;

exports.sendResetEmail = async (to, link) => {
  if (!configured()) {
    if (process.env.NODE_ENV !== "production") {
      console.log(`[dev] Password reset link for ${to}: ${link}`);
    }
    return;
  }
  const port = Number(process.env.SMTP_PORT || 465);
  transporter ||= nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
  });
  await transporter.sendMail({
    from: process.env.MAIL_FROM || process.env.SMTP_USER,
    to,
    subject: "Reset your DependencyGuard password",
    text: `Use this link to set a new password (valid for 30 minutes):\n${link}\n\nIf you did not ask for this, ignore this email.`,
    html: `<p>Use this link to set a new password (valid for 30 minutes):</p><p><a href="${link}">Reset password</a></p><p>If you did not ask for this, ignore this email.</p>`,
  });
};
