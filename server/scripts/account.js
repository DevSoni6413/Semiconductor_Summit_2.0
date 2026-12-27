/**
 * Account tool for the organisers: create faculty and coordinator accounts,
 * reset a password, list staff accounts, or delete an account, directly in the
 * live database.
 *
 * Run it from the project folder with:  npm run account
 * (scripts/account.mjs copies the server to a local folder, installs its
 * packages there, then runs this file.)
 *
 * The database connection string is typed in (hidden) or taken from
 * MONGODB_URI. It is used only for this run and never saved or printed.
 * Every new or reset password is random and must be changed at first sign-in.
 */
const crypto = require('crypto');
const dns = require('dns');
const readline = require('readline');
const mongoose = require('mongoose');
const User = require('../models/User');

// ── Input ────────────────────────────────────────────────────────────────
// One readline for the whole run. Lines are queued so piped input (tests)
// works the same as typing.
const rl = readline.createInterface({ input: process.stdin, output: process.stdout, terminal: process.stdin.isTTY });
const queue = [];
const waiting = [];
let inputClosed = false;
rl.on('line', (line) => (waiting.length ? waiting.shift()(line) : queue.push(line)));
rl.on('close', () => {
    inputClosed = true;
    while (waiting.length) waiting.shift()(null);
});

let muted = false;
const realWrite = rl._writeToOutput ? rl._writeToOutput.bind(rl) : null;
if (realWrite) {
    rl._writeToOutput = (text) => {
        if (!muted) return realWrite(text);
        if (text.includes('\n') || text.includes('\r')) return realWrite('\n');
        return realWrite('*'.repeat(text.length));
    };
}

/** Ask a question; returns the trimmed answer ('' at end of input). */
const ask = (question, { hidden = false } = {}) => new Promise((resolve) => {
    process.stdout.write(question);
    muted = hidden && process.stdin.isTTY;
    const done = (line) => {
        muted = false;
        if (!process.stdin.isTTY) process.stdout.write('\n');
        resolve(line === null ? '' : String(line).trim());
    };
    if (queue.length) done(queue.shift());
    else if (inputClosed) done(null);
    else waiting.push(done);
});

const yes = (answer) => /^y(es)?$/i.test(answer);

// ── Helpers ──────────────────────────────────────────────────────────────
/** Random, easy-to-type password: three groups of four, e.g. Hk7m-Qp2r-Wz9d */
const newPassword = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
    const group = () => Array.from({ length: 4 }, () => chars[crypto.randomInt(chars.length)]).join('');
    for (;;) {
        const pw = `${group()}-${group()}-${group()}`;
        // Make sure it has an upper-case letter, a lower-case letter and a digit
        if (/[A-Z]/.test(pw) && /[a-z]/.test(pw) && /\d/.test(pw)) return pw;
    }
};

const validEmail = (email) => /^\S+@\S+\.\S+$/.test(email);

/** Host and database name of a connection string, never its user or password. */
const describeUri = (uri) => {
    try {
        const url = new URL(uri);
        return { host: url.hostname, dbName: decodeURIComponent(url.pathname.replace(/^\//, '')) };
    } catch {
        return null;
    }
};

const line = () => console.log('─'.repeat(60));

const showCredentials = (user, password, what) => {
    console.log();
    line();
    console.log(`  ${what}`);
    console.log(`  Name:      ${user.name}`);
    console.log(`  Role:      ${user.role}`);
    console.log(`  Email:     ${user.email}`);
    console.log(`  Password:  ${password}`);
    line();
    console.log('  Give these to the person privately. They must choose a new');
    console.log('  password the first time they sign in.');
    console.log('  This password is shown only once and is not saved anywhere.');
    console.log('  This tool sends no email. To email a new person their sign-in details,');
    console.log('  use the faculty dashboard: User Management, Add Faculty / Coordinator.');
    line();
    console.log();
};

// ── Actions ──────────────────────────────────────────────────────────────
const createAccount = async (role) => {
    console.log(`\nNew ${role} account (leave optional answers empty)\n`);
    const name = await ask('Full name (e.g. Dr. Upesh Patel): ');
    if (!name) return console.log('Cancelled: a name is required.\n');

    const email = (await ask('Email: ')).toLowerCase();
    if (!validEmail(email)) return console.log('Cancelled: that is not a valid email address.\n');
    if (await User.exists({ email })) {
        return console.log(`Cancelled: ${email} already has an account. Use "Reset a password" instead.\n`);
    }

    const phone = await ask('Phone (optional): ');
    const genderAnswer = (await ask('Gender for the avatar: m / f / other (optional): ')).toLowerCase();
    const gender = { m: 'male', male: 'male', f: 'female', female: 'female', other: 'other' }[genderAnswer] || '';
    const department = (await ask('Department [Electronics & Communication]: ')) || 'Electronics & Communication';

    console.log(`\nAbout to create: ${role} "${name}" <${email}>`);
    if (!yes(await ask('Create this account? (y/N): '))) return console.log('Cancelled. Nothing was changed.\n');

    const password = newPassword();
    const user = await User.create({
        name, email, phone, gender, department,
        college: 'CHARUSAT',
        role,
        password,
        mustChangePassword: true,
        verificationStatus: 'approved',
        paymentStatus: 'completed',
        verifiedAt: new Date(),
    });
    showCredentials(user, password, 'Account created');
};

const resetPassword = async () => {
    const email = (await ask('\nEmail of the account: ')).toLowerCase();
    const user = email && await User.findOne({ email });
    if (!user) return console.log('No account has that email. Nothing was changed.\n');

    console.log(`Found: ${user.role} "${user.name}" <${user.email}>`);
    if (!yes(await ask('Give this account a new password? (y/N): '))) return console.log('Cancelled. Nothing was changed.\n');

    const password = newPassword();
    user.password = password;          // hashed by the model before saving
    user.mustChangePassword = true;
    await user.save();
    showCredentials(user, password, 'Password reset');
};

const deleteAccount = async () => {
    const email = (await ask('\nEmail of the account to delete: ')).toLowerCase();
    const user = email && await User.findOne({ email });
    if (!user) return console.log('No account has that email. Nothing was changed.\n');

    console.log(`\nFound: ${user.role} "${user.name}" <${user.email}>`);
    if (user.registrationId) console.log(`  Registration ID: ${user.registrationId}`);
    console.log(`  Payment: ${user.paymentStatus}${user.razorpayPaymentId ? ` (${user.razorpayPaymentId})` : ''}`);
    console.log(`  Created: ${user.createdAt ? user.createdAt.toISOString().slice(0, 10) : 'unknown'}`);

    if (user.role === 'faculty' && await User.countDocuments({ role: 'faculty' }) === 1) {
        console.log('  ⚠️  This is the ONLY faculty account. After deleting it, nobody can manage');
        console.log('      the site until you create a faculty account again (option 1).');
        if (!yes(await ask('  Delete the only faculty account anyway? (y/N): '))) {
            return console.log('Not deleted. Nothing was changed.\n');
        }
    }
    if (user.paymentStatus === 'completed' && user.role === 'participant') {
        console.log('  ⚠️  This participant has PAID. Deleting removes their registration.');
    }

    console.log('\nThis cannot be undone.');
    const confirm = (await ask(`Type the email again to delete this account: `)).toLowerCase();
    if (confirm !== user.email) return console.log('Not deleted: the email did not match. Nothing was changed.\n');

    await User.deleteOne({ _id: user._id });
    console.log(`\nDeleted: ${user.role} "${user.name}" <${user.email}>\n`);
};

const listStaff = async () => {
    const staff = await User.find({ role: { $in: ['faculty', 'coordinator'] } })
        .select('name email role mustChangePassword')
        .sort({ role: 1, name: 1 })
        .lean();
    const participants = await User.countDocuments({ role: 'participant' });
    console.log();
    if (!staff.length) console.log('No faculty or coordinator accounts yet.');
    for (const u of staff) {
        const note = u.mustChangePassword ? '  (has not changed the first password yet)' : '';
        console.log(`  ${u.role.padEnd(12)} ${u.name}  <${u.email}>${note}`);
    }
    console.log(`\n  Participants: ${participants}\n`);
};

/**
 * Connects to the database. On some networks Node on Windows can't find the DNS
 * server ("querySrv ECONNREFUSED"); then look the address up with public DNS instead.
 */
const connect = async (uri) => {
    const options = { serverSelectionTimeoutMS: 15000 };
    try {
        await mongoose.connect(uri, options);
    } catch (err) {
        if (!/query(Srv|Txt)/.test(err.message)) throw err;
        console.log('This network could not look up the database address. Trying public DNS ...');
        await mongoose.disconnect().catch(() => {});
        dns.setServers(['8.8.8.8', '1.1.1.1']);
        dns.promises.setServers(['8.8.8.8', '1.1.1.1']);
        await mongoose.connect(uri, options);
    }
};

// ── Main ─────────────────────────────────────────────────────────────────
const main = async () => {
    console.log('\nSemiconductor Summit: account tool\n');

    let uri = process.env.MONGODB_URI || '';
    if (!uri) {
        console.log('Paste the database connection string (mongodb+srv://...).');
        console.log('It stays hidden, is used only for this run and is never saved.');
        uri = await ask('Connection string: ', { hidden: true });
    }
    const target = uri.startsWith('mongodb') && describeUri(uri);
    if (!target) {
        console.log('That does not look like a MongoDB connection string. Nothing was changed.');
        return;
    }
    if (!target.dbName || target.dbName === 'test') {
        console.log('The connection string has no database name. Add it after ".mongodb.net/",');
        console.log('e.g. ...mongodb.net/semiconductor_summit?retryWrites=true&w=majority');
        return;
    }

    console.log(`\nConnecting to database "${target.dbName}" on ${target.host} ...`);
    try {
        await connect(uri);
    } catch (err) {
        const reason = /auth/i.test(err.message)
            ? 'the username or password in the connection string is wrong.'
            : err.message;
        console.log(`Could not connect: ${reason}`);
        return;
    }
    console.log('Connected.\n');

    for (;;) {
        console.log('What would you like to do?');
        console.log('  1  Create a faculty account');
        console.log('  2  Create a coordinator account');
        console.log('  3  Reset a password');
        console.log('  4  List staff accounts');
        console.log('  5  Delete an account');
        console.log('  6  Exit');
        const choice = await ask('Choose 1-6: ');
        try {
            if (choice === '1') await createAccount('faculty');
            else if (choice === '2') await createAccount('coordinator');
            else if (choice === '3') await resetPassword();
            else if (choice === '4') await listStaff();
            else if (choice === '5') await deleteAccount();
            else if (choice === '6' || choice === '' && inputClosed) break;
            else console.log('Please type a number from 1 to 6.\n');
        } catch (err) {
            console.log(`Something went wrong, nothing was saved: ${err.message}\n`);
        }
    }
};

main()
    .catch((err) => console.log(`Error: ${err.message}`))
    .finally(async () => {
        rl.close();
        await mongoose.disconnect().catch(() => {});
        console.log('Bye.');
    });
