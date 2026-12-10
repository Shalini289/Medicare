const nodemailer = require("nodemailer");

const getMailConfig = () => {
  const user = process.env.SMTP_USER?.trim() || process.env.EMAIL?.trim();
  const password = (process.env.SMTP_PASS || process.env.EMAIL_PASS || "").replace(/\s/g, "");

  if (!user || !password) return null;

  const host = process.env.SMTP_HOST?.trim();
  const port = Number(process.env.SMTP_PORT || (host ? 587 : 465));
  const secure = process.env.SMTP_SECURE
    ? String(process.env.SMTP_SECURE).toLowerCase() === "true"
    : !host;

  return {
    from: process.env.EMAIL_FROM?.trim() || `MediCare <${user}>`,
    transport: host
      ? { host, port, secure, auth: { user, pass: password } }
      : { service: "gmail", auth: { user, pass: password } },
  };
};

const sendEmail = async (to, subject, text) => {
  const config = getMailConfig();
  if (!config) {
    console.error("Email not sent: configure SMTP_USER and SMTP_PASS (or EMAIL and EMAIL_PASS) in backend/.env");
    return false;
  }

  const transporter = nodemailer.createTransport({
    ...config.transport,
    connectionTimeout: 8000,
    greetingTimeout: 8000,
    socketTimeout: 12000,
  });
  let timeoutId;

  try {
    await Promise.race([
      transporter.sendMail({ from: config.from, to, subject, text }),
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
