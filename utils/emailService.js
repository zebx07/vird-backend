const nodemailer = require("nodemailer");

const sendVerificationEmail = async (toEmail, verificationToken) => {
  const transporter = nodemailer.createTransport({
    service: "Gmail", // or "Outlook", "Yahoo", or use SMTP settings
    auth: {
      user:'officialvird@gmail.com',       // e.g. your@gmail.com
      pass:'eksmzmpjsidncuxk'
  // Gmail App Password or real password
    },
  });

  const verificationLink = `https://vird-app.web.app/verify-email/${verificationToken}`; // Change to your frontend link

  const mailOptions = {
    from: `"Vird App" <${process.env.EMAIL_USER}>`,
    to: toEmail,
    subject: "Verify Your Vird Account",
    html: `
      <h3>Assalamu Alaikum!</h3>
      <p>Please click the button below to verify your email address:</p>
      <a href="${verificationLink}" style="padding: 10px 20px; background-color: #4CAF50; color: white; text-decoration: none; border-radius: 4px;">
        Verify Email
      </a>
      <p>This link will expire in 24 hours.</p>
    `,
  };

  await transporter.sendMail(mailOptions);
};

module.exports = {
  sendVerificationEmail
};

