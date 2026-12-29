/**
 * Local test server (started by `npm run test-env` in the project root).
 *
 * - Runs the real backend (index.js) against a temporary in-memory MongoDB,
 *   created fresh on every start and deleted on exit. The live database is
 *   never touched.
 * - Registration is open (REGISTRATION_OPEN=true) — only here.
 * - Emails are saved as HTML files in EMAIL_OUTBOX_DIR instead of being sent.
 * - Seeds the test accounts from ./test-accounts.js.
 */
const http = require('http');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { startFakeRazorpay } = require('./fake-razorpay');

// One-click sign-in for the local site: http://localhost:5173/__test/login-as/<who>
const LOGIN_AS = {
    male: 'participant@test.local',
    female: 'participant2@test.local',
    faculty: 'faculty@test.local',
    faculty2: 'faculty2@test.local',
    coordinator: 'coordinator@test.local',
};
const HELPER_PORT = 3002;

/** Tiny local-only helper that signs in as a test account and hands the session to the site. */
const startLoginHelper = (users) => {
    http.createServer(async (req, res) => {
        res.setHeader('Access-Control-Allow-Origin', 'http://localhost:5173');
        res.setHeader('Content-Type', 'application/json');
        // npm run crowd-clear: removes the students made by npm run crowd-test
        if (req.method === 'POST' && req.url === '/clear-crowd') {
            const { deletedCount } = await require('../models/User')
                .deleteMany({ role: 'participant', email: /^crowd-[a-z0-9]+-\d+@test\.local$/ });
            res.end(JSON.stringify({ deleted: deletedCount }));
            return;
        }
        const who = decodeURIComponent((req.url || '').replace(/^\/login-as\//, '').split('?')[0]);
        const account = users.find(u => u.email === LOGIN_AS[who]);
        if (!account) {
            res.statusCode = 404;
            res.end(JSON.stringify({ error: `Unknown test account "${who}". Use: ${Object.keys(LOGIN_AS).join(', ')}` }));
            return;
        }
        try {
            const r = await fetch(`http://localhost:${process.env.PORT}/api/auth/login`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify({ email: account.email, password: account.password }),
            });
            res.statusCode = r.status;
            res.end(await r.text());
        } catch (err) {
            res.statusCode = 500;
            res.end(JSON.stringify({ error: err.message }));
        }
    }).listen(HELPER_PORT, '127.0.0.1');
};

let mongo;
let stopping = false;
/** Closes the database. scripts/test-env.mjs then deletes its folder, unless it's being kept. */
const stop = async () => {
    if (stopping) return;
    stopping = true;
    await require('mongoose').connection.close().catch(() => {});
    if (mongo) await mongo.stop({ doCleanup: !process.env.TEST_DB_DIR }).catch(() => {});
    process.exit(0);
};
process.on('SIGINT', stop);
process.on('SIGTERM', stop);
process.on('SIGHUP', stop);
process.on('message', (msg) => { if (msg === 'stop') stop(); }); // from scripts/test-env.mjs
process.on('disconnect', stop); // scripts/test-env.mjs was closed
process.stdout.on('error', () => {}); // its output went with it

const start = async () => {
    console.log('⏳ Starting the temporary test database (first run downloads MongoDB once, ~1 min)…');
    // Fresh, empty database each start, unless started with --keep
    // (npm run test-env -- --keep), which reuses the database from last time.
    const dbDir = process.env.TEST_DB_DIR;
    const keepDir = process.env.TEST_DB_KEEP ? dbDir : null;
    if (dbDir) require('fs').mkdirSync(dbDir, { recursive: true });
    mongo = await MongoMemoryServer.create(dbDir
        ? { instance: { dbPath: dbDir, storageEngine: 'wiredTiger' } }
        : undefined);
    if (keepDir) console.log(`💾 Keeping test data between restarts (${keepDir})`);

    // Fixed test values, always applied (so this can never point at the live database)
    const testEnv = {
        MONGODB_URI: mongo.getUri('semiconductor_summit_test'),
        PORT: '3001',
        HOST: '127.0.0.1', // this computer only, not the network
        NODE_ENV: 'development',
        LOG_LEVEL: 'info',
        JWT_SECRET: 'local-test-environment-only-not-a-real-secret',
        JWT_EXPIRES_IN: '7d',
        REGISTRATION_OPEN: 'true',
        EMAIL_DRY_RUN: 'true',
        EMAIL_USER: 'summit@test.local', // the contact form's messages go here
        REGISTRATION_FEE: '299',
        FRONTEND_URL: 'http://localhost:5173',
        // Payments are checked against a fake Razorpay (server/dev/fake-razorpay.js)
        RAZORPAY_API_BASE: 'http://127.0.0.1:3003',
        RAZORPAY_KEY_ID: 'rzp_test_local',
        RAZORPAY_KEY_SECRET: 'local-test-secret',
        RAZORPAY_WEBHOOK_SECRET: 'local-webhook-secret',
        PAYMENTS_NOT_BEFORE: '2026-01-01',
        CORS_ORIGIN: 'http://localhost:5173',
    };
    Object.assign(process.env, testEnv);

    startFakeRazorpay({ port: 3003, keyId: testEnv.RAZORPAY_KEY_ID, keySecret: testEnv.RAZORPAY_KEY_SECRET });

    // Start the real server
    require('../index.js');

    const mongoose = require('mongoose');
    await mongoose.connection.asPromise();

    const User = require('../models/User');
    const Announcement = require('../models/Announcement');
    const { users, announcements } = require('./test-accounts');

    // Add the test accounts that aren't there yet (all of them on a fresh database)
    const created = [];
    for (const data of users) {
        created.push(await User.findOne({ email: data.email }) || await User.create(data));
    }
    const byRole = (role) => created.find(u => u.role === role);
    const today = new Date().toISOString().slice(0, 10);
    if (await Announcement.countDocuments() === 0) {
        for (const a of announcements) {
            await Announcement.create({ ...a, date: today, postedBy: byRole(a.role)._id });
        }
    }

    startLoginHelper(users);

    console.log('\n✅ Test environment ready');
    if (keepDir) {
        // Accounts made while testing (not the built-in test accounts) that are still here
        const builtIn = users.map(u => u.email);
        const kept = await User.find({ email: { $nin: builtIn } }).select('name email role').lean();
        console.log('   Mode:     KEEP: accounts and changes are saved between restarts');
        console.log(kept.length
            ? `   Kept:     ${kept.length} account(s) you created: ${kept.map(u => `${u.name} <${u.email}>`).join(', ')}`
            : '   Kept:     no accounts of your own yet. Register one now and it stays.');
    } else {
        console.log('   Mode:     FRESH: everything you create is deleted when you stop.');
        console.log('             To keep accounts between restarts, use  npm run test-env:keep');
    }
    console.log('   Site:     http://localhost:5173');
    console.log('   Payments: fake Razorpay at http://localhost:3003/pay (no real money)');
    console.log('   Accounts: see TESTING.md (faculty, coordinator, participant)');
    console.log('   Emails:   saved to ' + (process.env.EMAIL_OUTBOX_DIR || 'server/dev/outbox/') + ' instead of being sent');
    console.log('   Open a dashboard already signed in (in another terminal, from the project folder):');
    for (const who of Object.keys(LOGIN_AS)) {
        console.log(`     npm run dash:${who}`);
    }
    console.log('');

};

start().catch((err) => {
    console.error('❌ Test environment failed to start:', err);
    process.exit(1);
});
