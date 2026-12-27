const crypto = require('crypto');
const { google } = require('googleapis');
const fs = require('fs');
const path = require('path');
const templates = require('./emailTemplates');

const { SUMMIT } = templates;

// Strip any surrounding quotes from env vars (common .env mistake)
const clean = (v) => (v || '').replace(/^"|"$/g, '').trim();

const EMAIL_USER = clean(process.env.EMAIL_USER);
const GMAIL_CLIENT_ID = clean(process.env.GMAIL_CLIENT_ID);
const GMAIL_CLIENT_SECRET = clean(process.env.GMAIL_CLIENT_SECRET);
const GMAIL_REFRESH_TOKEN = clean(process.env.GMAIL_REFRESH_TOKEN);

// ── OAuth2 client ───────────────────────────────────────────────────────────
const oAuth2Client = new google.auth.OAuth2(
  GMAIL_CLIENT_ID,
  GMAIL_CLIENT_SECRET,
  'https://developers.google.com/oauthplayground'
);
if (GMAIL_REFRESH_TOKEN) {
  oAuth2Client.setCredentials({ refresh_token: GMAIL_REFRESH_TOKEN });
}
const gmail = google.gmail({ version: 'v1', auth: oAuth2Client });

// ── RFC 2047 — encode non-ASCII subjects so they don't garble ───────────────
// Line breaks are removed first: in a subject they could add extra recipients
const encodeSubject = (text) => {
  const s = String(text).replace(/[\x00-\x1F\x7F]+/g, ' ');
  return /^[\x20-\x7E]*$/.test(s) ? s : `=?UTF-8?B?${Buffer.from(s).toString('base64')}?=`;
};

// Every email goes to exactly one plain address ("a@x.com,b@y.com" would reach two people)
const isOneAddress = (to) => /^[^\s@,;:<>()[\]"\\]+@[^\s@,;:<>()[\]"\\]+$/.test(String(to));

// ── Build raw RFC-2822 email and base64url-encode it ────────────────────────
// Bodies are base64-encoded (most reliable with Gmail API — prevents styling strip)
const buildRawEmail = ({ to, subject, html, text = '' }) => {
  const boundary = `----=_Part_${crypto.randomUUID()}`;
  // One version of the message, as base64 split into 76-char lines per RFC 2045
  const part = (type, body) => [
    `--${boundary}`,
    `Content-Type: ${type}; charset=UTF-8`,
    `Content-Transfer-Encoding: base64`,
    ``,
    Buffer.from(body, 'utf-8').toString('base64').replace(/(.{76})/g, '$1\r\n'),
    ``,
  ];
  const raw = [
    `From: "${SUMMIT.name}" <${EMAIL_USER}>`,
    `To: ${to}`,
    `Subject: ${encodeSubject(subject)}`,
    `MIME-Version: 1.0`,
    `Content-Type: multipart/alternative; boundary="${boundary}"`,
    ``,
    ...part('text/plain', text),
    ...part('text/html', html),   // last = the version mail apps prefer
    `--${boundary}--`,
  ].join('\r\n');
  return Buffer.from(raw).toString('base64url');
};

// ── Send via Gmail API ──────────────────────────────────────────────────────
const sendMail = async (mailOpts) => {
  const raw = buildRawEmail(mailOpts);
  try {
    return await gmail.users.messages.send({ userId: 'me', requestBody: { raw } });
  } catch (err) {
    const gErr = err.response?.data?.error;
    if (gErr) {
      console.error(`❌ Gmail API error [${gErr.code}]: ${gErr.message}`);
      if (gErr.errors) console.error('   Details:', JSON.stringify(gErr.errors));
    } else {
      console.error(`❌ Gmail send error: ${err.message}`);
    }
    throw err;
  }
};

// ── Retry wrapper — up to 3 attempts with exponential back-off ───────────────
// Delays: 1 s → 2 s → 4 s  (covers transient Gmail API / network blips)
const sendWithRetry = async (mailOpts, maxAttempts = 3) => {
  if (!isOneAddress(mailOpts.to)) {
    console.error('❌ Email not sent: the recipient is not a single valid address');
    return false;
  }
  // Local test environment: save the email as an HTML file instead of sending it
  if (process.env.EMAIL_DRY_RUN === 'true') {
    const outbox = process.env.EMAIL_OUTBOX_DIR || path.join(__dirname, '..', 'dev', 'outbox');
    await fs.promises.mkdir(outbox, { recursive: true });
    const safeTo = String(mailOpts.to).replace(/[^a-z0-9@._-]/gi, '_');
    const file = path.join(outbox, `${Date.now()}-${safeTo}.html`);
    await fs.promises.writeFile(file, mailOpts.html || '');
    console.log(`✉️  [test] Email "${mailOpts.subject}" to ${mailOpts.to} saved to ${file}`);
    return true;
  }
  if (!emailReady()) {
    console.warn(`⚠️  Email "${mailOpts.subject}" not sent: Gmail is not set up yet`);
    return false;
  }
  let lastErr;
  for (let attempt = 1; attempt <= maxAttempts; attempt++) {
    try {
      await sendMail(mailOpts);
      return true; // success
    } catch (err) {
      lastErr = err;
      if (attempt < maxAttempts) {
        const delay = Math.pow(2, attempt - 1) * 1000; // 1000, 2000, 4000 ms
        console.warn(`⚠️  Email attempt ${attempt}/${maxAttempts} failed — retrying in ${delay / 1000}s…`);
        await new Promise(r => setTimeout(r, delay));
      }
    }
  }
  console.error(`❌ Email failed after ${maxAttempts} attempts: ${lastErr?.message}`);
  return false; // all attempts exhausted
};

// ── Generate password ───────────────────────────────────────────────────────
// Three random groups of four that are easy to type, e.g. Hk7m-Qp2r-Wz9d
const generatePassword = () => {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
  const group = () => Array.from({ length: 4 }, () => chars[crypto.randomInt(chars.length)]).join('');
  for (;;) {
    const pw = `${group()}-${group()}-${group()}`;
    if (/[A-Z]/.test(pw) && /[a-z]/.test(pw) && /\d/.test(pw)) return pw;
  }
};

// ── Verify Gmail API ────────────────────────────────────────────────────────
const verifyEmailTransporter = async () => {
  if (process.env.EMAIL_DRY_RUN === 'true') {
    console.log('✉️  Test mode — emails are saved as files, not sent');
    return true;
  }
  if (!EMAIL_USER || !GMAIL_CLIENT_ID || !GMAIL_CLIENT_SECRET || !GMAIL_REFRESH_TOKEN) {
    console.warn('⚠️  Gmail API credentials incomplete — emails will NOT be sent');
    return false;
  }
  try {
    const { token } = await oAuth2Client.getAccessToken();
    console.log(`✅ Gmail API ready — sending as ${EMAIL_USER}`);
    console.log(`   → Access token obtained: ${token ? 'yes' : 'no'}`);
    return true;
  } catch (err) {
    console.error(`❌ Gmail API auth failed: ${err.message}`);
    return false;
  }
};

// ── The emails (their design is in emailTemplates.js) ───────────────────────
const deliver = async (what, to, email) => {
  const sent = await sendWithRetry({ to, ...email });
  if (sent) console.log(`✅ ${what} email sent to ${to}`);
  else console.error(`❌ ${what} email failed for ${to}`);
  return sent;
};

const sendCredentialsEmail = (user, password) =>
  deliver('Welcome', user.email, templates.welcome(user, password));

/** A new faculty or coordinator account. No password when they chose their own (Google sign-up). */
const sendStaffWelcomeEmail = (user, password) =>
  deliver('Staff welcome', user.email, templates.staffWelcome(user, password));

const sendRejectionEmail = (user, reason) =>
  deliver('Rejection', user.email, templates.rejection(user, reason));

/** validMinutes: how long it works, or null when it replaces the old password. */
const sendPasswordResetEmail = (user, newPassword, validMinutes = null) =>
  deliver('Password reset', user.email, templates.passwordReset(user, newPassword, validMinutes));

/** A security notice only: it never includes the new password. */
const sendPasswordChangedEmail = (user) =>
  deliver('Password changed', user.email, templates.passwordChanged(user));

/** One announcement to one person; the caller goes through the participants. */
const sendAnnouncementEmail = (user, announcement) =>
  deliver('Announcement', user.email, templates.announcement(user, announcement));

/** The website's contact form, to the summit's own inbox. */
const sendContactEmail = (message) =>
  deliver('Contact form', EMAIL_USER, templates.contact(message));

/** True when emails can actually go out (Gmail API set up, or saved as files in the test environment). */
const emailReady = () =>
  process.env.EMAIL_DRY_RUN === 'true' ||
  Boolean(EMAIL_USER && GMAIL_CLIENT_ID && GMAIL_CLIENT_SECRET && GMAIL_REFRESH_TOKEN);

module.exports = {
  emailReady,
  generatePassword,
  isOneAddress,
  sendStaffWelcomeEmail,
  sendCredentialsEmail,
  sendRejectionEmail,
  sendPasswordResetEmail,
  sendPasswordChangedEmail,
  sendContactEmail,
  sendAnnouncementEmail,
  verifyEmailTransporter
};
