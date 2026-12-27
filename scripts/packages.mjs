import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

/** Fingerprint of package-lock.json, saved after each install. */
export const lockHash = (dir) =>
    crypto.createHash('sha1').update(fs.readFileSync(path.join(dir, 'package-lock.json'))).digest('hex');

/** True when the saved install matches package-lock.json and no package is missing. */
export const packagesReady = (dir, stamp, { dev = true } = {}) => {
    if (!fs.existsSync(stamp) || fs.readFileSync(stamp, 'utf8') !== lockHash(dir)) return false;
    const { packages } = JSON.parse(fs.readFileSync(path.join(dir, 'package-lock.json'), 'utf8'));
    return Object.entries(packages).every(([where, info]) =>
        !where || info.optional || info.devOptional || info.peer || (info.dev && !dev)
        || fs.existsSync(path.join(dir, where, 'package.json')));
};
