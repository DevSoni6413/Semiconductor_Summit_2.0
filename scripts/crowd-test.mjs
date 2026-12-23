/**
 * npm run crowd-test: pretends to be hundreds of students registering, and shows
 * how many got through. Only works on the local test site (start it first with
 * npm run test-env), so no real payments, emails or accounts are involved.
 *
 *   npm run crowd-test                 600 students, all at the same moment
 *   npm run crowd-test -- 100          100 students at the same moment
 *   npm run crowd-test -- 20 3         20 students, one every 3 seconds
 *   npm run crowd-clear                delete the students these tests made
 */
if (process.argv[2] === 'clear') {
    try {
        const res = await fetch('http://127.0.0.1:3002/clear-crowd', { method: 'POST' });
        if (!res.ok) throw new Error(`error ${res.status}`);
        console.log(`\nDeleted ${(await res.json()).deleted} test students. Refresh the dashboard to see it.\n`);
        process.exit(0);
    } catch {
        console.error('\nCould not clear: is the test site running? Start it with  npm run test-env\n');
        process.exit(1);
    }
}

const total = Math.min(1000, Math.max(1, Number(process.argv[2]) || 600));
const gapSeconds = Math.max(0, Number(process.argv[3]) || 0);
const API = 'http://127.0.0.1:3001/api';
const PAY = 'http://127.0.0.1:3003';
const run = Date.now().toString(36);   // new emails on every run

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** fetch, trying again when Windows refuses many new connections at once. */
const send = async (url, options) => {
    for (let attempt = 0; ; attempt++) {
        try {
            return await fetch(url, options);
        } catch (err) {
            if (err.cause?.code !== 'ECONNREFUSED' || attempt >= 4) throw err;
            await sleep(500 * 2 ** attempt + Math.random() * 500);
        }
    }
};

/** Pays on the fake Razorpay and downloads the receipt, like a student would. */
const pay = async (n) => {
    const student = { name: `Crowd Student ${n}`, email: `crowd-${run}-${n}@test.local`, phone: String(9100000000 + n) };
    const page = await (await send(`${PAY}/pay`, { method: 'POST', body: new URLSearchParams({ ...student, amount: 299 }) })).text();
    const paymentId = page.match(/pay_[A-Za-z0-9]+/)[0];
    const receipt = await (await send(`${PAY}/receipt/${paymentId}.pdf`)).arrayBuffer();
    return { ...student, paymentId, receipt };
};

const register = async ({ receipt, ...student }) => {
    const form = new FormData();
    const fields = { ...student, college: 'CHARUSAT', department: 'EC', yearOfStudy: '2nd Year', eventChoices: '{"day1Workshop":"fpga"}' };
    for (const [key, value] of Object.entries(fields)) form.append(key, value);
    form.append('pdfReceipt', new Blob([receipt], { type: 'application/pdf' }), 'receipt.pdf');
    const started = Date.now();
    try {
        const res = await send(`${API}/register`, { method: 'POST', body: form });
        const body = await res.json().catch(() => ({}));
        return { ok: res.status === 201, id: body.registrationId, why: body.error || `error ${res.status}`, seconds: (Date.now() - started) / 1000 };
    } catch (err) {
        return { ok: false, why: err.cause?.code || err.message, seconds: (Date.now() - started) / 1000 };
    }
};

try {
    await fetch(`${API}/health`);
    await fetch(`${PAY}/pay`);
} catch {
    console.error('\nThe test site is not running. Start it in another terminal with  npm run test-env  and try again.\n');
    process.exit(1);
}

console.log(`\nPreparing ${total} students with a test payment each…`);
const students = [];
for (let n = 1; n <= total; n += 25) {
    students.push(...await Promise.all(Array.from({ length: Math.min(25, total - n + 1) }, (_, i) => pay(n + i))));
}

console.log(gapSeconds ? `Registering one student every ${gapSeconds} seconds…` : `Registering all ${total} at the same moment…`);
const started = Date.now();
const results = await Promise.all(students.map(async (student, i) => {
    await sleep(i * gapSeconds * 1000);
    return register(student);
}));

const ok = results.filter((r) => r.ok);
const waits = results.map((r) => r.seconds).sort((a, b) => a - b);
console.log(`
  Registered:            ${ok.length} of ${total}
  Different IDs given:   ${new Set(ok.map((r) => r.id).filter(Boolean)).size}
  Typical wait:          ${waits[Math.floor(waits.length / 2)].toFixed(1)} seconds
  Longest wait:          ${waits.at(-1).toFixed(1)} seconds
  Total time:            ${((Date.now() - started) / 1000).toFixed(1)} seconds`);
const reasons = {};
for (const r of results) if (!r.ok) reasons[r.why] = (reasons[r.why] || 0) + 1;
for (const [why, count] of Object.entries(reasons)) console.log(`  Failed (${count}):  ${why}`);
console.log('\nSee them on the faculty dashboard:  npm run dash:faculty\nDelete them again:              npm run crowd-clear\n');
process.exit(ok.length === total ? 0 : 1);
