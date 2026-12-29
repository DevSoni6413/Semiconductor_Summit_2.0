/**
 * npm run test-env — the local test environment (see TESTING.md).
 *
 * Starts the site (http://localhost:5173) and the real backend together,
 * against a temporary test database that is created fresh on every start.
 * Registration is open and emails are saved as files, only here; the live
 * site and live database are never touched.
 *
 * The project folder lives on Google Drive, where npm installs fail, so this
 * copies the project to a local folder on this PC and runs it from there.
 * Edits to src/, public/ and index.html are copied over while it runs, so
 * the page updates; restart it after changing the server or packages.
 */
import { spawn, spawnSync } from 'node:child_process';
import net from 'node:net';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { openInBrowser } from './open-url.mjs';
import { lockHash, packagesReady } from './packages.mjs';

const PROJECT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WORK = path.join(process.env.LOCALAPPDATA || os.tmpdir(), 'semicon-summit-test-env');
const SKIP = new Set(['node_modules', '.git', 'dist', '.claude', 'uploads', 'outbox', 'coverage']);
// Not in the project: writing there goes through Google Drive, which can freeze the
// test server for many seconds when a lot of emails are saved
const OUTBOX = path.join(process.env.LOCALAPPDATA || os.tmpdir(), 'semicon-summit-test-emails');
// npm run test-env -- --keep: reuse the test database between restarts (outside the
// working copy, which is refreshed on every start)
const KEEP_DB = process.argv.includes('--keep')
    ? path.join(process.env.LOCALAPPDATA || os.tmpdir(), 'semicon-summit-test-db')
    : null;
// Otherwise a new database each time, always in this one folder: deleted on stop, and
// again on the next start in case the last run was cut off (window closed, PC shut down)
const FRESH_DB = path.join(process.env.LOCALAPPDATA || os.tmpdir(), 'semicon-summit-test-fresh-db');
const deleteFreshDb = async () => {
    // The database can take a moment to close, and its files can't be deleted until then
    for (let tries = 0; ; tries++) {
        try {
            fs.rmSync(FRESH_DB, { recursive: true, force: true });
            return;
        } catch (err) {
            if (tries >= 40) throw err;
            await new Promise((r) => setTimeout(r, 250));
        }
    }
};

const log = (msg) => console.log(`\x1b[33m[test-env]\x1b[0m ${msg}`);

/** Fresh copy of the project in WORK, keeping the installed packages. */
const copyProject = () => {
    fs.mkdirSync(WORK, { recursive: true });
    const keep = (dir) => {
        if (!fs.existsSync(dir)) return;
        for (const entry of fs.readdirSync(dir)) {
            if (entry === 'node_modules') continue;
            const full = path.join(dir, entry);
            if (dir === WORK && entry === 'server') keep(full);
            else fs.rmSync(full, { recursive: true, force: true });
        }
    };
    keep(WORK);
    fs.cpSync(PROJECT, WORK, {
        recursive: true,
        filter: (src) => src === PROJECT || !SKIP.has(path.basename(src)),
    });
};

/**
 * The live index.html only lets the page call the live server (Content Security
 * Policy). Allow the local test server too, in the working copy only.
 */
const allowLocalServer = () => {
    const file = path.join(WORK, 'index.html');
    const html = fs.readFileSync(file, 'utf8');
    if (html.includes('http://localhost:3001')) return;
    // 3001: the test server. 3002: the one-click test sign-in helper.
    fs.writeFileSync(file, html.replace('connect-src', 'connect-src http://localhost:3001 http://localhost:3002'));
};

/** npm ci in dir, only when its package-lock.json changed or a package is missing. */
const ensureInstalled = (dir, label) => {
    const stamp = path.join(dir, 'node_modules', '.test-env-lock-hash');
    if (packagesReady(dir, stamp)) return;
    log(`Installing ${label} packages (only the first time, a few minutes)…`);
    const result = spawnSync('npm', ['ci', '--no-audit', '--no-fund'], { cwd: dir, stdio: 'inherit', shell: true });
    if (result.status !== 0) {
        console.error(`npm ci failed for the ${label}.`);
        process.exit(1);
    }
    fs.writeFileSync(stamp, lockHash(dir));
};

/** Mirror edits in the project into the working copy while running. */
const watchEdits = () => {
    const mirror = (from, to) => {
        try {
            if (fs.existsSync(from) && fs.statSync(from).isFile()) {
                fs.mkdirSync(path.dirname(to), { recursive: true });
                fs.copyFileSync(from, to);
            } else if (!fs.existsSync(from)) {
                fs.rmSync(to, { recursive: true, force: true });
            }
        } catch {
            // A file mid-sync on Drive; the next change event copies it
        }
    };
    for (const dir of ['src', 'public']) {
        try {
            fs.watch(path.join(PROJECT, dir), { recursive: true }, (_event, file) => {
                if (file) mirror(path.join(PROJECT, dir, file), path.join(WORK, dir, file));
            });
        } catch {
            log(`Could not watch ${dir}/ — restart to pick up edits there.`);
        }
    }
    try {
        fs.watch(path.join(PROJECT, 'index.html'), () => {
            mirror(path.join(PROJECT, 'index.html'), path.join(WORK, 'index.html'));
            try { allowLocalServer(); } catch { /* retried on the next change */ }
        });
    } catch {
        // Not critical
    }
};

/** True when something is already listening on this port on localhost (IPv4 or IPv6). */
const busyOn = (port, host) => new Promise((resolve) => {
    const probe = net.createServer()
        .once('error', (err) => resolve(err.code === 'EADDRINUSE'))
        .once('listening', () => probe.close(() => resolve(false)))
        .listen(port, host);
});
const portInUse = async (port) => (await busyOn(port, '127.0.0.1')) || (await busyOn(port, '::1'));

// Already running (e.g. in another terminal)? Then just open the site again.
const alreadyRunning = await fetch('http://localhost:3002/login-as/__ping', { signal: AbortSignal.timeout(1500) })
    .then(() => true, () => false);
if (alreadyRunning && await portInUse(5173)) {
    console.log(`
[test-env] The test site is already running in another terminal, so I'm just
           opening it: http://localhost:5173
           To stop it, press Ctrl+C in the terminal where it's running
           (or close that terminal).
`);
    if (!process.argv.includes('--no-open')) openInBrowser('http://localhost:5173');
    process.exit(0);
}

for (const port of [5173, 3001, 3002, 3003]) {
    if (await portInUse(port)) {
        console.error(`
[test-env] The test site is already running (port ${port} is in use).
           It's probably open in another terminal: use that one, or stop it there
           with Ctrl+C (or close that terminal), then run  npm run test-env  again.
`);
        process.exit(1);
    }
}

log(`Copying the project to ${WORK}`);
copyProject();
allowLocalServer();
ensureInstalled(WORK, 'site');
ensureInstalled(path.join(WORK, 'server'), 'server');
fs.mkdirSync(OUTBOX, { recursive: true });
await deleteFreshDb();

const server = spawn(process.execPath, ['dev/test-server.js'], {
    cwd: path.join(WORK, 'server'),
    stdio: ['inherit', 'pipe', 'inherit', 'ipc'], // ipc: to ask it to stop (see stopAll)
    env: { ...process.env, EMAIL_OUTBOX_DIR: OUTBOX, TEST_DB_DIR: KEEP_DB || FRESH_DB, TEST_DB_KEEP: KEEP_DB ? 'true' : '' },
});

// Show the server's output, and open the website once everything is ready
// (skip with: npm run test-env -- --no-open)
let opened = process.argv.includes('--no-open');
server.stdout.on('data', (chunk) => {
    process.stdout.write(chunk);
    if (!opened && String(chunk).includes('Test environment ready')) {
        opened = true;
        openInBrowser('http://localhost:5173');
    }
});

// localhost only: the site is reachable from this computer, not the network
const site = spawn(process.execPath, ['node_modules/vite/bin/vite.js', '--host', 'localhost', '--port', '5173', '--strictPort'], {
    cwd: WORK,
    stdio: 'inherit',
    env: {
        ...process.env,
        VITE_API_URL: 'http://localhost:3001/api',
        VITE_REGISTRATION_OPEN: 'true',
        VITE_TEST_MODE: 'true',
        VITE_PAYMENT_LINK: 'http://localhost:3003/pay',
    },
});

watchEdits();

let stopping = false;
const stopAll = (code = 0) => {
    if (stopping) return;
    stopping = true;
    log(`Stopping the test environment (the test database is ${KEEP_DB ? 'kept' : 'deleted'}).`);
    site.kill();
    const finish = async () => {
        try {
            await deleteFreshDb();
        } catch {
            log('The test database is still in use. The next start deletes it.');
        }
        process.exit(code);
    };
    if (server.exitCode !== null || server.signalCode !== null) return finish();
    // On Windows kill() ends the server at once, before it can close the database and
    // delete it. So ask it to stop, and only force it if that takes too long.
    server.once('exit', finish);
    if (server.connected) server.send('stop', () => {});
    setTimeout(() => server.kill(), 8000);
};
process.on('SIGINT', () => stopAll(0));
process.on('SIGTERM', () => stopAll(0));
process.on('SIGHUP', () => stopAll(0)); // the terminal window was closed
server.on('exit', (code) => { if (!stopping) { log('The test server stopped.'); stopAll(code ?? 1); } });
site.on('exit', (code) => { if (!stopping) { log('The site stopped.'); stopAll(code ?? 1); } });
