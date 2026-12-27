/**
 * The real server with pretend payments and no emails, for finding out how many
 * registrations a hosting plan can take. Runs on a separate, temporary Render
 * service with its own empty database. Never use it for the live site.
 *
 *   Start command:  node dev/crowd-server.js
 *   Setting:        TEST_MONGODB_URI  (an empty database made for this test)
 *
 * Then, from this PC:  node scripts/crowd-remote.mjs <address of the test server> 20
 */
const crypto = require('crypto');
const http = require('http');
const os = require('os');
const path = require('path');
const mongoose = require('mongoose');
const { payment } = require('./fake-razorpay');
const { users } = require('./test-accounts');

const DB_NAME = 'crowd_test';
const PAY_PORT = 3003;
const RAZORPAY_DELAY_MS = 200;   // roughly how long the real Razorpay takes to answer

const stop = (why) => { console.error(`\nNOT STARTED: ${why}\n`); process.exit(1); };

/** Safety lock: only a database server that holds nothing but this test's own data. */
const checkDatabase = async (uri) => {
    const conn = await mongoose.createConnection(uri, { serverSelectionTimeoutMS: 20000 }).asPromise();
    try {
        const { databases } = await conn.db.admin().listDatabases({ nameOnly: true });
        return databases.map((d) => d.name).filter((name) => !['admin', 'local', 'config', DB_NAME].includes(name));
    } finally {
        await conn.close();
    }
};

/** Payment IDs look like pay_CROWD<10-digit phone><anything>: paid by that phone, just now. */
const startPretendPayments = () => http.createServer((req, res) => {
    const id = req.url.split('/').pop();
    const phone = id.match(/^pay_CROWD(\d{10})/)?.[1];
    setTimeout(() => {
        res.writeHead(phone ? 200 : 400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(phone ? payment(id, { contact: `+91${phone}` }) : { error: { description: 'The id provided does not exist' } }));
    }, RAZORPAY_DELAY_MS);
}).listen(PAY_PORT, '127.0.0.1');

const start = async () => {
    const given = process.env.TEST_MONGODB_URI;
    if (!given) stop('TEST_MONGODB_URI is not set.');
    if (process.env.MONGODB_URI) stop('MONGODB_URI is set. This looks like the live server; remove that setting.');
    let uri;
    try {
        uri = new URL(given.trim());
        uri.pathname = `/${DB_NAME}`;
    } catch {
        stop('TEST_MONGODB_URI is not a valid connection string.');
    }

    let others;
    try {
        others = await checkDatabase(uri.href);
    } catch (err) {
        stop(`could not check the test database (${err.message}).`);
    }
    if (others.length) stop(`this database server also holds other data (${others.join(', ')}). Use a new, empty one.`);

    // Always these values, whatever is set on the service
    for (const name of ['EMAIL_USER', 'GMAIL_CLIENT_ID', 'GMAIL_CLIENT_SECRET', 'GMAIL_REFRESH_TOKEN',
        'CLOUDINARY_CLOUD_NAME', 'CLOUDINARY_API_KEY', 'CLOUDINARY_API_SECRET']) delete process.env[name];
    Object.assign(process.env, {
        MONGODB_URI: uri.href,
        NODE_ENV: 'production',
        JWT_SECRET: crypto.randomBytes(32).toString('hex'),
        REGISTRATION_OPEN: 'true',
        REGISTRATION_FEE: '299',
        PAYMENTS_NOT_BEFORE: '2026-01-01',
        EMAIL_DRY_RUN: 'true',
        EMAIL_OUTBOX_DIR: path.join(os.tmpdir(), 'crowd-test-emails'),
        RAZORPAY_API_BASE: `http://127.0.0.1:${PAY_PORT}`,
        RAZORPAY_KEY_ID: 'rzp_test_crowd',
        RAZORPAY_KEY_SECRET: 'crowd-test',
        RAZORPAY_WEBHOOK_SECRET: crypto.randomBytes(16).toString('hex'),
    });
    startPretendPayments();

    require('../index.js');
    await mongoose.connection.asPromise();
    const User = require('../models/User');
    const faculty = users.find((u) => u.role === 'faculty');
    if (!await User.exists({ email: faculty.email })) await User.create(faculty);

    let peak = 0;
    setInterval(() => {
        const mb = Math.round(process.memoryUsage().rss / 1048576);
        if (mb > peak) { peak = mb; console.log(`[crowd test] highest memory so far: ${peak} MB`); }
    }, 1000).unref();
    console.log('\nCROWD TEST SERVER READY: pretend payments, no emails, empty test database\n');
};

start().catch((err) => stop(err.message));
