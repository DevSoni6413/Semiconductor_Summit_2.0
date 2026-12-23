/**
 * Sends emails in the background, one after another, so nobody waits for Gmail
 * while registering. Gmail allows about 60 emails a minute per mailbox (6000 quota
 * units, 100 per email); one every 1.1 seconds stays under that.
 *
 * Welcome emails go before announcement emails. A welcome email that fails, or is
 * lost because the server restarted, is marked as failed on the participant, so the
 * faculty dashboard lists it with its Resend button.
 */
const User = require('../models/User');
const logger = require('../utils/logger');
const { sendCredentialsEmail } = require('./emailService');

const INTERVAL_MS = Number(process.env.EMAIL_INTERVAL_MS) || 1100;
const MAX_AT_ONCE = 5;

const welcome = [];
const bulk = [];
let active = 0;
let timer = null;
let stopped = false;

const tick = () => {
    timer = null;
    if (stopped) return;
    if (active < MAX_AT_ONCE) {
        const job = welcome.shift() || bulk.shift();
        if (job) {
            active++;
            job().catch((err) => logger.error('Background email failed', { error: err.message }))
                .finally(() => { active--; });
        }
    }
    if (welcome.length || bulk.length) timer = setTimeout(tick, INTERVAL_MS);
};
const add = (list, job) => {
    list.push(job);
    timer ??= setTimeout(tick, active ? INTERVAL_MS : 0);
};

/** Welcome email with the password. Call after the user is saved with it. */
const queueCredentialsEmail = (user, password) => {
    const savedHash = user.password;
    add(welcome, async () => {
        // Password changed or reset meanwhile, or account deleted: this email would be wrong
        const current = await User.findById(user._id).select('password');
        if (!current) return;
        if (current.password !== savedHash) {
            await User.updateOne({ _id: user._id }, { $unset: { credentialsEmailQueuedAt: 1 } });
            return;
        }
        const sent = await sendCredentialsEmail(user, password).catch(() => false);
        await User.updateOne({ _id: user._id }, sent
            ? { $set: { credentialsEmailSent: true }, $unset: { credentialsEmailQueuedAt: 1, credentialsEmailFailedAt: 1 } }
            : { $set: { credentialsEmailSent: false, credentialsEmailFailedAt: new Date() }, $unset: { credentialsEmailQueuedAt: 1 } });
        if (!sent) logger.error('Welcome email could not be sent', { userId: user._id });
    });
};

/** Sends to many people; resolves with how many were sent. */
const queueBulk = (recipients, send) => Promise.all(recipients.map((to) => new Promise((resolve) => {
    add(bulk, async () => {
        let sent = false;
        try { sent = Boolean(await send(to)); } finally { resolve(sent); }
    });
}))).then((results) => results.filter(Boolean).length);

/** Welcome emails that were waiting when the server stopped: show them as failed. */
const markUnsentAsFailed = () => User.updateMany(
    { credentialsEmailQueuedAt: { $exists: true } },
    { $set: { credentialsEmailSent: false, credentialsEmailFailedAt: new Date() }, $unset: { credentialsEmailQueuedAt: 1 } });

/** On shutdown: use the time left for welcome emails, then mark the rest. */
const shutdown = async (waitMs) => {
    const until = Date.now() + waitMs;
    while ((welcome.length || active) && Date.now() < until) await new Promise((r) => setTimeout(r, 200));
    stopped = true;
    await markUnsentAsFailed();
};

module.exports = { queueCredentialsEmail, queueBulk, markUnsentAsFailed, shutdown };
