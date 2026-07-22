const nodemailer = require('nodemailer');
const logger = require('./logger');

// Dev-safe by default: if real SMTP credentials aren't configured (the
// common case for a personal/local install of this app), emails are sent
// to a throwaway Ethereal test inbox instead of failing outright or, worse,
// silently pretending to send real mail. Every "sent" email logs an
// Ethereal preview URL so verification/reset links are still inspectable
// and clickable during local development — see
// https://ethereal.email/ (a nodemailer project, not a third party we're
// trusting with real user data since no real email ever goes there).
let cachedTransporter = null;
let usingEthereal = false;

async function getTransporter() {
  if (cachedTransporter) return cachedTransporter;

  if (process.env.SMTP_HOST) {
    cachedTransporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT ?? 587),
      secure: process.env.SMTP_SECURE === 'true',
      auth: process.env.SMTP_USER ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS } : undefined,
    });
    logger.info(`mailer: using configured SMTP host ${process.env.SMTP_HOST}`);
    return cachedTransporter;
  }

  const testAccount = await nodemailer.createTestAccount();
  cachedTransporter = nodemailer.createTransport({
    host: testAccount.smtp.host,
    port: testAccount.smtp.port,
    secure: testAccount.smtp.secure,
    auth: { user: testAccount.user, pass: testAccount.pass },
  });
  usingEthereal = true;
  logger.warn('mailer: no SMTP_HOST configured — using a throwaway Ethereal test inbox (dev-safe, no real email is sent).');
  return cachedTransporter;
}

async function sendMail({ to, subject, html, text }) {
  const transporter = await getTransporter();
  const info = await transporter.sendMail({
    from: process.env.MAIL_FROM || 'Mutual Fund Analyzer <no-reply@mutualfundanalyzer.local>',
    to,
    subject,
    text,
    html,
  });
  if (usingEthereal) {
    const previewUrl = nodemailer.getTestMessageUrl(info);
    logger.info(`mailer: (Ethereal, not a real inbox) "${subject}" to ${to} — preview: ${previewUrl}`);
  } else {
    logger.info(`mailer: sent "${subject}" to ${to}`);
  }
  return info;
}

module.exports = { sendMail };
