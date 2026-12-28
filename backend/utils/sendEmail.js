const nodemailer = require("nodemailer");

const sendEmail = async (to, subject, text) => {
  const user = process.env.EMAIL?.trim();
  const password = (process.env.EMAIL_PASS || "").replace(/\s/g, "");

  if (!user || !password) {
    console.error("Email not sent: configure EMAIL and EMAIL_PASS in backend/.env");
    return false;
  }

  const transporter = nodemailer.createTransport({
    service: "gmail",
    auth: { user, pass: password },
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 12000,
  });
  let timeoutId;

  try {
    await Promise.race([
      transporter.sendMail({ from: `MediCare <${user}>`, to, subject, text }),
      new Promise((_, reject) => {
        timeoutId = setTimeout(() => {
          transporter.close();
          reject(new Error("Email sending timed out after 15 seconds"));
        }, 15000);
      }),
    ]);
    return true;
  } catch (err) {
    console.error(`Email failed for ${to}: ${err.code || "MAIL_ERROR"} ${err.message}`);
    return false;
  } finally {
    clearTimeout(timeoutId);
    transporter.close();
  }
};

module.exports = sendEmail;
