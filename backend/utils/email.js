const nodemailer = require("nodemailer");

exports.sendPasswordReset = async (user, url) => {
  const transport = nodemailer.createTransport({
    host: process.env.EMAIL_HOST,
    port: process.env.EMAIL_PORT || 587,
    auth: { user: process.env.EMAIL_USERNAME, pass: process.env.EMAIL_PASSWORD },
  });
  const firstName = user.name.split(" ")[0];

  await transport.sendMail({
    from: `RoyalFeast <${process.env.EMAIL_FROM || process.env.EMAIL_USERNAME}>`,
    to: user.email,
    subject: "Reset your RoyalFeast password",
    text: `Hi ${firstName},

Open this link to choose a new password. It works for 10 minutes:
${url}

If you did not ask for this, you can ignore this email.`,
  });
};
