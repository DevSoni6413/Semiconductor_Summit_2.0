/**
 * How every email looks (Semiconductor Summit 3.0 colours). Each function returns
 * { subject, html, text }; emailService.js sends them. `text` is the plain version
 * for mail apps that don't show HTML, which also helps to stay out of spam.
 *
 * For the next summit, change SUMMIT below and public/images/email/summit3-header.jpg.
 */
const SITE = (process.env.FRONTEND_URL || 'https://semisummit2026.charusat.ac.in').replace(/\/+$/, '');

const SUMMIT = {
  name: 'Semiconductor Summit 3.0',
  short: 'Summit 3.0',
  dates: '23–25 March 2027',
  venue: 'EC Department (A6 Building), CHARUSAT, Changa',
  email: 'semisummit.ec@charusat.ac.in',
  header: `${SITE}/images/email/summit3-header.jpg`,
  home: `${SITE}/summit-3`,
  login: `${SITE}/summit-3/login`,
  register: `${SITE}/summit-3/register`,
  travel: `${SITE}/summit-3/travel`,
};

const C = {
  page: '#ECE6D8', card: '#FFFDF8', dark: '#061A12', darkSoft: '#0B2A1E', line: '#E5DCC8',
  ink: '#10251B', body: '#44564C', muted: '#76857C',
  cream: '#F6E7C6', gold: '#F6CF4E', goldDeep: '#8A6410', green: '#185B40', red: '#A33A2B',
};
const SANS = "'Segoe UI',Roboto,Helvetica,Arial,sans-serif";
const MONO = "'SFMono-Regular',Consolas,'Courier New',monospace";

/** What people typed is shown as text, never as HTML. */
const esc = (value) => String(value ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

const table = (inner, { style = '', bg = '', width = '100%' } = {}) =>
  `<table role="presentation" border="0" cellpadding="0" cellspacing="0" width="${width}"${bg ? ` bgcolor="${bg}"` : ''} style="${bg ? `background-color:${bg};` : ''}${style}">${inner}</table>`;

const paragraph = (html, style = '') =>
  `<p style="margin:0 0 20px;font-family:${SANS};font-size:16px;line-height:1.65;color:${C.body};${style}">${html}</p>`;

const heading = (eyebrow, title, color = C.goldDeep) => `
  <p style="margin:0 0 8px;font-family:${SANS};font-size:12px;font-weight:700;letter-spacing:2px;text-transform:uppercase;color:${color};">${eyebrow}</p>
  <h1 style="margin:0 0 16px;font-family:${SANS};font-size:27px;line-height:1.25;font-weight:700;color:${C.ink};">${title}</h1>`;

const button = (href, label) => table(`<tr><td align="center" style="padding:4px 0 28px;">
  ${table(`<tr><td align="center" bgcolor="${C.gold}" style="border-radius:10px;background-color:${C.gold};">
    <a href="${href}" target="_blank" style="display:inline-block;padding:15px 38px;font-family:${SANS};font-size:16px;font-weight:700;color:${C.dark};text-decoration:none;border-radius:10px;">${label}</a>
  </td></tr>`, { width: '' })}
</td></tr>`);

const note = (html) => table(`<tr><td style="padding:14px 18px;border-left:3px solid ${C.gold};background-color:#F8F1DF;">
  <p style="margin:0;font-family:${SANS};font-size:14px;line-height:1.6;color:${C.body};">${html}</p>
</td></tr>`);

const sectionTitle = (label) =>
  `<p style="margin:0 0 12px;font-family:${SANS};font-size:15px;font-weight:700;color:${C.ink};">${label}</p>`;

const bullets = (items) => table(items.map((item) => `<tr>
  <td width="18" valign="top" style="padding:0 0 9px;font-family:${SANS};font-size:15px;line-height:1.5;color:${C.goldDeep};">&#9632;</td>
  <td style="padding:0 0 9px;font-family:${SANS};font-size:15px;line-height:1.5;color:${C.body};">${esc(item)}</td></tr>`).join(''), { style: 'margin:0 0 20px;' });

/** One line of the dark pass: a small label with its value under it. */
const passRow = (label, value, { mono = false, size = 18, color = '#FFFFFF' } = {}) => `<tr><td style="padding:0 0 16px;">
  <p style="margin:0 0 4px;font-family:${SANS};font-size:12px;color:#A6DFC4;">${label}</p>
  <p style="margin:0;font-family:${mono ? MONO : SANS};font-size:${size}px;line-height:1.3;font-weight:700;color:${color};word-break:break-all;">${esc(value)}</p>
</td></tr>`;

/** The dark "summit pass": who it is for on top, how to sign in below the tear line. */
const pass = ({ top = '', email, password }) => table(`
  ${top ? `<tr><td class="pad" style="padding:24px 26px 8px;">${top}</td></tr>
  <tr><td style="padding:0 26px;"><div style="border-top:2px dashed #2B5A45;font-size:0;line-height:0;">&nbsp;</div></td></tr>` : ''}
  <tr><td class="pad" style="padding:${top ? 20 : 26}px 26px 10px;">
    ${table(`${passRow('Sign in with this email', email, { size: 16 })}
    ${password ? passRow('Temporary password', password, { mono: true, size: 23, color: C.gold }) : ''}`)}
  </td></tr>`, { bg: C.darkSoft, style: 'border-radius:14px;margin:0 0 26px;' });

const layout = ({ preview, content }) => `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <meta name="color-scheme" content="light">
  <meta name="supported-color-schemes" content="light">
  <title>${SUMMIT.name}</title>
  <style>
    body { margin: 0 !important; padding: 0 !important; width: 100% !important; }
    img { border: 0; display: block; }
    @media only screen and (max-width: 600px) {
      .outer { padding: 0 !important; }
      .card { border-radius: 0 !important; }
      .inner { padding: 30px 22px 28px !important; }
      .pad { padding-left: 20px !important; padding-right: 20px !important; }
      .half { display: block !important; width: 100% !important; }
    }
  </style>
</head>
<body style="margin:0;padding:0;background-color:${C.page};">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;color:${C.page};">${preview}</div>
  ${table(`<tr><td class="outer" align="center" style="padding:32px 12px;">
    ${table(`
      <tr><td bgcolor="${C.dark}" align="center" style="background-color:${C.dark};">
        <a href="${SUMMIT.home}" target="_blank" style="text-decoration:none;">
          <img src="${SUMMIT.header}" width="600" alt="${SUMMIT.name}" style="display:block;width:100%;max-width:600px;height:auto;font-family:${SANS};font-size:26px;line-height:90px;font-weight:700;color:${C.cream};text-align:center;">
        </a>
      </td></tr>
      <tr><td height="4" bgcolor="${C.gold}" style="height:4px;font-size:0;line-height:0;background-color:${C.gold};">&nbsp;</td></tr>
      <tr><td class="inner" bgcolor="${C.card}" style="padding:40px 44px 36px;background-color:${C.card};">${content}</td></tr>
      <tr><td class="pad" bgcolor="${C.dark}" align="center" style="padding:26px 40px;background-color:${C.dark};">
        <p style="margin:0 0 6px;font-family:${SANS};font-size:14px;font-weight:700;color:${C.cream};">${SUMMIT.name}</p>
        <p style="margin:0 0 10px;font-family:${SANS};font-size:13px;line-height:1.6;color:#A9BDB2;">${SUMMIT.dates}<br>${SUMMIT.venue}</p>
        <p style="margin:0;font-family:${SANS};font-size:13px;color:#A9BDB2;">Questions? <a href="mailto:${SUMMIT.email}" style="color:${C.gold};text-decoration:none;">${SUMMIT.email}</a></p>
      </td></tr>`, { width: '600', style: 'width:100%;max-width:600px;border-radius:16px;overflow:hidden;' }).replace('<table ', '<table class="card" ')}
  </td></tr>`, { bg: C.page })}
</body>
</html>`;

const plain = (lines) => [...lines, '', SUMMIT.name, `${SUMMIT.dates}, ${SUMMIT.venue}`, `Questions? ${SUMMIT.email}`]
  .filter((line) => line !== null).join('\n');

const firstName = (name) => String(name || '').trim().split(/\s+/)[0] || 'there';

const eventsOf = (user) => {
  const ec = user.eventChoices || {};
  const list = [
    ec.panelDiscussion && 'Inaugural Talk & Panel Discussion',
    ec.day1Workshop === 'rtl-gds' && 'RTL to GDS II Workshop',
    ec.day1Workshop === 'fpga' && 'FPGA Interfacing Workshop',
    ec.expertInsights && 'Expert Insights: VLSI vs Embedded',
    ec.sharkTank && 'Silicon Shark Tank',
    ec.aiInVlsi && 'Impact of AI in VLSI',
    ec.treasureHunt && 'Silicon Jackpot',
    ec.silentGallery && 'Silicon Ideas Gallery',
  ].filter(Boolean);
  return list.length ? list : (user.selectedEvents || []).map(String);
};

/** Registration confirmed: the summit pass with the ID and the first password. */
const welcome = (user, password) => {
  const events = eventsOf(user);
  const id = user.registrationId;
  const top = table(`<tr>
    <td class="half" width="55%" valign="top">${table(passRow('Participant', user.name, { size: 19 }))}</td>
    ${id ? `<td class="half" width="45%" valign="top">${table(passRow('Registration ID', id, { mono: true, size: 25, color: C.gold }))}</td>` : ''}
  </tr>`);
  return {
    subject: `You're registered for ${SUMMIT.name}${id ? ` (${id})` : ''}`,
    html: layout({
      preview: `Your registration ID and sign-in details are inside. See you on ${SUMMIT.dates}.`,
      content: `
        ${heading('Registration confirmed', `You're in, ${esc(firstName(user.name))}!`)}
        ${paragraph(`Your payment is verified and your place at <strong style="color:${C.ink};">${SUMMIT.name}</strong> is confirmed. This is your summit pass. Keep this email safe.`)}
        ${pass({ top, email: user.email, password })}
        ${button(SUMMIT.login, 'Open my dashboard')}
        ${table(`<tr>
          <td class="half" width="40%" valign="top" style="padding:0 16px 22px 0;">${sectionTitle('When')}${paragraph(SUMMIT.dates, 'margin:0;font-size:15px;')}</td>
          <td class="half" width="60%" valign="top" style="padding:0 0 22px;">${sectionTitle('Where')}${paragraph(`${SUMMIT.venue}<br><a href="${SUMMIT.travel}" style="color:${C.green};font-weight:600;">How to get here</a>`, 'margin:0;font-size:15px;')}</td>
        </tr>`, { style: `border-top:1px solid ${C.line};padding-top:22px;` })}
        ${events.length ? `${sectionTitle('Your events')}
          ${bullets(events)}` : ''}
        ${note(`<strong style="color:${C.ink};">Keep your account safe.</strong> Choose your own password after you sign in, and don't share this email.`)}`,
    }),
    text: plain([`You're in, ${firstName(user.name)}!`, '', `Your place at ${SUMMIT.name} is confirmed.`, '',
      id ? `Registration ID: ${id}` : null, `Email: ${user.email}`, `Temporary password: ${password}`, `Sign in: ${SUMMIT.login}`, '',
      ...(events.length ? ['Your events:', ...events.map((e) => `- ${e}`), ''] : []),
      'Choose your own password after you sign in.']),
  };
};

/** What a new staff member can do after signing in. */
const STAFF = {
  faculty: { title: 'Faculty', can: ['See and export registrations', 'Add participants and staff, and reset passwords', 'Post announcements', 'Manage the photo gallery'] },
  coordinator: { title: 'Coordinator', can: ['Post announcements', 'Upload photos to the gallery', 'Upload documents'] },
};

/** A new faculty or coordinator account. `password` only if it was made for them on the dashboard. */
const staffWelcome = (user, password) => {
  const { title, can } = STAFF[user.role];
  const top = table(`<tr>
    <td class="half" width="60%" valign="top">${table(passRow('Name', user.name, { size: 19 }))}</td>
    <td class="half" width="40%" valign="top">${table(passRow('Role', title, { size: 19, color: C.gold }))}</td>
  </tr>`);
  return {
    subject: `Your ${title.toLowerCase()} account for ${SUMMIT.name}`,
    html: layout({
      preview: 'Your sign-in details for the summit dashboard are inside.',
      content: `
        ${heading(`${title} account`, `Welcome to the team, ${esc(user.name)}`)}
        ${paragraph(`Your ${title.toLowerCase()} account for <strong style="color:${C.ink};">${SUMMIT.name}</strong> is ready. ${password ? 'Sign in with the details below, and then choose your own password.' : 'Sign in with this email and the password you chose.'}`)}
        ${pass({ top, email: user.email, password })}
        ${button(SUMMIT.login, 'Sign in')}
        ${sectionTitle('What you can do')}
        ${bullets(can)}
        ${note(`<strong style="color:${C.ink};">Please keep this email private.</strong> If you didn't expect it, write to us.`)}`,
    }),
    text: plain([`Welcome to the team, ${user.name}`, '', `Your ${title.toLowerCase()} account for ${SUMMIT.name} is ready.`, '',
      `Email: ${user.email}`, password ? `Temporary password: ${password}` : null, `Sign in: ${SUMMIT.login}`, '',
      'What you can do:', ...can.map((c) => `- ${c}`), password ? '' : null, password ? 'Choose your own password after you sign in.' : null]),
  };
};

/**
 * Temporary password. Asked for with Forgot Password it works for `minutes`; without
 * `minutes`, faculty reset the password themselves and it replaces the old one.
 */
const passwordReset = (user, password, minutes) => {
  const intro = minutes
    ? `Use this temporary password within <strong style="color:${C.ink};">${minutes} minutes</strong>. After you sign in, you choose a new password of your own.`
    : 'The summit team has reset your password. Sign in with this temporary password, and then choose a new one of your own.';
  const warning = minutes
    ? `<strong style="color:${C.ink};">Didn't ask for this?</strong> You can ignore this email. Your current password still works, and this one expires on its own.`
    : `<strong style="color:${C.ink};">Didn't expect this?</strong> Your old password no longer works. Write to us if you have a question.`;
  return {
    subject: 'Your temporary password for Semiconductor Summit',
    html: layout({
      preview: minutes ? `It works for ${minutes} minutes.` : 'The summit team has reset your password.',
      content: `
        ${heading('Password reset', `Hello ${esc(firstName(user.name))}, here is your temporary password`)}
        ${paragraph(intro)}
        ${pass({ email: user.email, password })}
        ${button(SUMMIT.login, 'Sign in')}
        ${note(warning)}`,
    }),
    text: plain([`Hello ${firstName(user.name)},`, '', minutes ? `This temporary password works for ${minutes} minutes.` : 'The summit team has reset your password.', '',
      `Email: ${user.email}`, `Temporary password: ${password}`, `Sign in: ${SUMMIT.login}`]),
  };
};

const passwordChanged = (user) => ({
  subject: 'Your Semiconductor Summit password was changed',
  html: layout({
    preview: 'If this was you, there is nothing to do.',
    content: `
      ${heading('Account security', 'Your password was changed')}
      ${paragraph(`Hello ${esc(firstName(user.name))}, the password of your summit account was just changed. If this was you, there is nothing to do.`)}
      ${button(SUMMIT.login, 'Sign in')}
      ${note(`<strong style="color:${C.ink};">Wasn't you?</strong> Use Forgot Password on the sign-in page now, and write to us.`)}`,
  }),
  text: plain([`Hello ${firstName(user.name)},`, '', 'The password of your summit account was just changed.', `If this wasn't you, use Forgot Password now: ${SUMMIT.login}`]),
});

/** Payment could not be verified. */
const rejection = (user, reason) => {
  const why = reason || 'We could not match your payment. Please check the Razorpay Payment ID and the receipt.';
  return {
    subject: `Your ${SUMMIT.short} registration needs attention`,
    html: layout({
      preview: 'We could not confirm your registration yet.',
      content: `
        ${heading('Registration not confirmed', `${esc(firstName(user.name))}, we couldn't verify your payment`, C.red)}
        ${paragraph(`Thank you for registering for ${SUMMIT.name}. Your place is not confirmed yet, for this reason:`)}
        ${table(`<tr><td style="padding:16px 18px;background-color:#FBEDE8;border-left:3px solid ${C.red};"><p style="margin:0;font-family:${SANS};font-size:15px;line-height:1.6;color:${C.ink};">${esc(why)}</p></td></tr>`, { style: 'margin:0 0 24px;' })}
        ${paragraph('If you have paid, please register again with the correct Payment ID and receipt.')}
        ${button(SUMMIT.register, 'Register again')}
        ${note(`<strong style="color:${C.ink};">Think this is a mistake?</strong> Reply to this email with your payment receipt and we will sort it out.`)}`,
    }),
    text: plain([`Hello ${firstName(user.name)},`, '', `We could not confirm your registration: ${why}`, '', `Register again: ${SUMMIT.register}`]),
  };
};

const announcement = (user, { title, content, targetEvent }) => ({
  subject: `${SUMMIT.short}: ${title}`,
  html: layout({
    preview: esc(String(content).slice(0, 110)),
    content: `
      ${heading(targetEvent ? `For participants of ${esc(targetEvent)}` : 'Announcement', esc(title))}
      ${paragraph(`Hello ${esc(firstName(user.name))},`)}
      ${paragraph(esc(content), 'white-space:pre-line;margin-bottom:28px;')}
      ${button(SUMMIT.login, 'Open my dashboard')}`,
  }),
  text: plain([title, '', `Hello ${firstName(user.name)},`, '', String(content), '', `Dashboard: ${SUMMIT.login}`]),
});

/** A message from the website's contact form, sent to the summit's own inbox. */
const contact = ({ name, email, subject, message }) => ({
  subject: `Website message: ${subject}`,
  html: layout({
    preview: `From ${esc(name)}`,
    content: `
      ${heading('Message from the website', esc(subject))}
      ${paragraph(`From <strong style="color:${C.ink};">${esc(name)}</strong><br><span style="word-break:break-all;">${esc(email)}</span>`)}
      ${table(`<tr><td style="padding:18px 20px;border:1px solid ${C.line};border-radius:10px;background-color:#FFFFFF;"><p style="margin:0;font-family:${SANS};font-size:16px;line-height:1.65;color:${C.ink};white-space:pre-line;">${esc(message)}</p></td></tr>`, { style: 'margin:0 0 24px;' })}
      ${note(`To answer, write to <strong style="color:${C.ink};word-break:break-all;">${esc(email)}</strong>.`)}`,
  }),
  text: [`From: ${name} (${email})`, `Subject: ${subject}`, '', message].join('\n'),
});

module.exports = { SUMMIT, welcome, staffWelcome, passwordReset, passwordChanged, rejection, announcement, contact };
