/**
 * npm run account: create faculty and coordinator accounts, reset a password,
 * or list staff accounts in the live database (see server/scripts/account.js).
 *
 * The project folder lives on Google Drive, where npm installs fail, so this
 * copies the server to a local folder on this PC, installs its packages there
 * (only the first time, or when they change), then runs the tool from there.
 */
import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { lockHash, packagesReady } from './packages.mjs';

const PROJECT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const WORK = path.join(process.env.LOCALAPPDATA || os.tmpdir(), 'semicon-summit-tools', 'server');
const SKIP = new Set(['node_modules', 'uploads', 'logs', 'outbox', 'coverage', '.env']);

const log = (msg) => console.log(`\x1b[33m[account]\x1b[0m ${msg}`);

// Fresh copy of the server code, keeping the installed packages
fs.mkdirSync(WORK, { recursive: true });
for (const entry of fs.readdirSync(WORK)) {
    if (entry !== 'node_modules') fs.rmSync(path.join(WORK, entry), { recursive: true, force: true });
}
const SERVER = path.join(PROJECT, 'server');
fs.cpSync(SERVER, WORK, {
    recursive: true,
    filter: (src) => src === SERVER || !SKIP.has(path.basename(src)),
});

// Install packages only when package-lock.json changed or a package is missing
const stamp = path.join(WORK, 'node_modules', '.account-tool-lock-hash');
if (!packagesReady(WORK, stamp, { dev: false })) {
    log('Installing packages (only the first time, about a minute)…');
    const result = spawnSync('npm', ['ci', '--omit=dev', '--no-audit', '--no-fund'], { cwd: WORK, stdio: 'inherit', shell: true });
    if (result.status !== 0) {
        console.error('Installing packages failed. Check the internet connection and try again.');
        process.exit(1);
    }
    fs.writeFileSync(stamp, lockHash(WORK));
}

const child = spawn(process.execPath, ['scripts/account.js'], { cwd: WORK, stdio: 'inherit' });
child.on('exit', (code) => process.exit(code ?? 0));
