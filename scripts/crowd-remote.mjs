/**
 * Sends pretend students to the separate crowd-test server (server/dev/crowd-server.js),
 * all at the same moment, and opens the faculty dashboard meanwhile.
 *
 *   node scripts/crowd-remote.mjs https://<test server>.onrender.com 20
 *
 * It refuses any other server: only the crowd-test server has the test faculty account.
 */
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { payment, receiptPdf } = require('../server/dev/fake-razorpay.js');
const { users } = require('../server/dev/test-accounts.js');

const total = Math.min(600, Math.max(1, Number(process.argv[3]) || 20));
const address = process.argv[2]?.replace(/\/+$/, '');
if (!/^https?:\/\//.test(address || '')) {
    console.error('\nUse:  node scripts/crowd-remote.mjs <address of the test server> <number of students>\n');
    process.exit(1);
}
const API = `${address}/api`;
const GIVE_UP_MS = 100_000;
const run = Date.now().toString(36);
const seconds = (since) => (Date.now() - since) / 1000;
const get = (url, options = {}) => fetch(url, { ...options, signal: AbortSignal.timeout(GIVE_UP_MS) });

const faculty = users.find((u) => u.role === 'faculty');
const signIn = await get(`${API}/auth/login`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: faculty.email, password: faculty.password }),
}).catch((err) => ({ ok: false, status: err.message }));
if (!signIn.ok) {
    console.error(`\nSTOPPED: this is not the crowd-test server, or it is not running (${signIn.status}). Nothing was sent.\n`);
    await new Promise((r) => setTimeout(r, 300));   // lets Windows close the connection first
    process.exit(1);
}
const { token } = await signIn.json();

const register = async (n) => {
    const phone = String(9100000000 + n);
    const paymentId = `pay_CROWD${phone}${run}`;
    const receipt = receiptPdf(payment(paymentId, { contact: `+91${phone}`, notes: { name: `Crowd Student ${n}` } }));
    const form = new FormData();
    const fields = {
        name: `Crowd Student ${n}`, email: `crowd-${run}-${n}@test.local`, phone, paymentId,
        college: 'CHARUSAT', department: 'EC', yearOfStudy: '2nd Year', eventChoices: '{"day1Workshop":"fpga"}',
    };
    for (const [key, value] of Object.entries(fields)) form.append(key, value);
    form.append('pdfReceipt', new Blob([receipt], { type: 'application/pdf' }), 'receipt.pdf');
    const started = Date.now();
    try {
        const res = await get(`${API}/register`, { method: 'POST', body: form });
        const body = await res.json().catch(() => ({}));
        return { ok: res.status === 201, id: body.registrationId, why: body.error || `error ${res.status}`, took: seconds(started) };
    } catch (err) {
        return { ok: false, why: err.cause?.code || err.message, took: seconds(started) };
    }
};

const openDashboard = async () => {
    const started = Date.now();
    const res = await get(`${API}/participants`, { headers: { Authorization: `Bearer ${token}` } }).catch(() => ({ ok: false }));
    await res.text?.().catch(() => {});
    return { ok: res.ok, took: seconds(started) };
};

const before = await openDashboard();
console.log(`\nRegistering ${total} students at the same moment…`);
const started = Date.now();
let running = true;
const dashboards = [];
const watching = (async () => {
    while (running) {
        dashboards.push(await openDashboard());
        await new Promise((r) => setTimeout(r, 1000));
    }
})();
const results = await Promise.all(Array.from({ length: total }, (_, i) => register(i + 1)));
const took = seconds(started);
running = false;
await watching;

const ok = results.filter((r) => r.ok);
const waits = results.map((r) => r.took).sort((a, b) => a - b);
console.log(`
  Registered:            ${ok.length} of ${total}
  Different IDs given:   ${new Set(ok.map((r) => r.id)).size}
  Typical wait:          ${waits[Math.floor(waits.length / 2)].toFixed(1)} seconds
  Longest wait:          ${waits.at(-1).toFixed(1)} seconds
  Speed:                 ${Math.round(ok.length / took * 60)} registrations a minute
  Faculty dashboard:     ${before.took.toFixed(1)} s before, up to ${Math.max(...dashboards.map((d) => d.took)).toFixed(1)} s during the rush, ${dashboards.filter((d) => !d.ok).length} of ${dashboards.length} failed`);
const reasons = {};
for (const r of results) if (!r.ok) reasons[r.why] = (reasons[r.why] || 0) + 1;
for (const [why, count] of Object.entries(reasons)) console.log(`  Failed (${count}):  ${why}`);
console.log();
process.exitCode = ok.length === total ? 0 : 1;
