/**
 * A fake Razorpay for the LOCAL test environment only (started by test-server.js).
 *
 *   http://localhost:3003/pay            checkout page: "pay" with any name/email/phone,
 *                                         get a Payment ID and a PDF receipt
 *   GET /v1/payments/:id                 the same API the real server calls on Razorpay
 *
 * It also holds ready-made payments for each loophole, so you can try them.
 * Nothing here talks to the real Razorpay or moves any money.
 */
const http = require('http');
const crypto = require('crypto');

const now = () => Math.floor(Date.now() / 1000);
const newId = () => 'pay_' + crypto.randomBytes(10).toString('base64').replace(/[^A-Za-z0-9]/g, '').slice(0, 14).padEnd(14, 'X');

const payment = (id, fields) => ({
    id, entity: 'payment', amount: 29900, currency: 'INR', status: 'captured', method: 'upi',
    amount_refunded: 0, refund_status: null, captured: true, email: '', contact: '',
    created_at: now(), notes: {}, ...fields,
});

// Ready-made payments that MUST be rejected (each one is a loophole)
const SCENARIOS = [
    { id: 'pay_TESTFRIEND0001', why: 'Someone else’s payment (paid by friend@test.local / 9000000077)', p: { email: 'friend@test.local', contact: '+919000000077', notes: { name: 'A Friend' } } },
    { id: 'pay_TESTFAILED0001', why: 'Failed payment', p: { status: 'failed', captured: false, email: 'you@test.local', contact: '+919000000099' } },
    { id: 'pay_TESTREFUND0001', why: 'Paid, then refunded', p: { status: 'refunded', amount_refunded: 29900, refund_status: 'full', email: 'you@test.local', contact: '+919000000099' } },
    { id: 'pay_TESTONERUPEE1', why: 'Paid only ₹1', p: { amount: 100, email: 'you@test.local', contact: '+919000000099' } },
    { id: 'pay_TESTOLD2025001', why: 'Last year’s payment (March 2025)', p: { created_at: Math.floor(Date.UTC(2025, 2, 10) / 1000), email: 'you@test.local', contact: '+919000000099' } },
    { id: 'pay_TESTUSD0000001', why: 'Paid in US dollars', p: { currency: 'USD', email: 'you@test.local', contact: '+919000000099' } },
];

/** A one-page PDF receipt (text is real, so the server's PDF check can read it). */
const receiptPdf = (p) => {
    const lines = [
        'Payment Receipt (TEST - not a real payment)',
        'Semiconductor Summit Registration',
        `Payment ID: ${p.id}`,
        `Amount: INR ${(p.amount / 100).toFixed(2)}`,
        `Status: ${p.status}`,
        `Paid by: ${p.notes?.name || '-'}`,
        `Email: ${p.email || '-'}`,
        `Phone: ${p.contact || '-'}`,
        `Date: ${new Date(p.created_at * 1000).toISOString().slice(0, 10)}`,
    ];
    const esc = (s) => s.replace(/[\\()]/g, (m) => '\\' + m).replace(/[^\x20-\x7E]/g, '?');
    const stream = lines.map((l, i) => `BT /F1 ${i === 0 ? 15 : 11} Tf 50 ${790 - i * 24} Td (${esc(l)}) Tj ET`).join('\n');
    const objects = [
        '<< /Type /Catalog /Pages 2 0 R >>',
        '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
        '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>',
        `<< /Length ${Buffer.byteLength(stream, 'latin1')} >>\nstream\n${stream}\nendstream`,
        '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    ];
    let out = '%PDF-1.4\n';
    const offsets = objects.map((o, i) => {
        const at = Buffer.byteLength(out, 'latin1');
        out += `${i + 1} 0 obj\n${o}\nendobj\n`;
        return at;
    });
    const xref = Buffer.byteLength(out, 'latin1');
    out += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n` + offsets.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('');
    out += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
    return Buffer.from(out, 'latin1');
};

const page = (title, body) => `<!doctype html><html><head><meta charset="utf-8"><title>${title}</title>
<meta name="viewport" content="width=device-width,initial-scale=1">
<style>
 body{font-family:system-ui,sans-serif;background:#f4f6fb;color:#1c2333;margin:0;padding:32px 16px}
 .card{max-width:560px;margin:0 auto 20px;background:#fff;border-radius:14px;padding:24px 26px;box-shadow:0 6px 24px rgba(20,30,60,.08)}
 h1{font-size:20px;margin:0 0 4px} .tag{display:inline-block;background:#fde68a;color:#7a4b00;font-size:12px;font-weight:700;padding:3px 8px;border-radius:6px;margin-bottom:12px}
 label{display:block;font-size:13px;font-weight:600;margin:14px 0 6px} input{width:100%;box-sizing:border-box;padding:10px 12px;border:1px solid #cdd3e0;border-radius:8px;font-size:15px}
 button,.btn{margin-top:18px;background:#2563eb;color:#fff;border:0;border-radius:8px;padding:11px 18px;font-size:15px;font-weight:600;cursor:pointer;text-decoration:none;display:inline-block}
 code{background:#eef2ff;padding:2px 6px;border-radius:5px;font-size:14px} table{width:100%;border-collapse:collapse;font-size:13px} td{padding:7px 4px;border-top:1px solid #eef0f5;vertical-align:top}
 .muted{color:#5b6478;font-size:13px} .big{font-size:20px;font-weight:700;letter-spacing:.02em}
</style></head><body>${body}</body></html>`;

const checkoutPage = () => page('Test payment', `
<div class="card">
  <span class="tag">TEST ONLY: fake Razorpay, no real money</span>
  <h1>Pay the registration fee</h1>
  <p class="muted">Use the same email (personal or university) or phone number you will register with, like on the real Razorpay page.</p>
  <form method="post" action="/pay">
    <label>Name<input name="name" required></label>
    <label>Email<input name="email" type="email" required></label>
    <label>Phone<input name="phone" required placeholder="10-digit mobile number"></label>
    <label>Amount (INR)<input name="amount" type="number" value="299" min="1"></label>
    <button type="submit">Pay ₹299</button>
  </form>
</div>
<div class="card">
  <h1>Ready-made payments that must be rejected</h1>
  <p class="muted">Use one of these Payment IDs on the registration form (with any receipt) to see each loophole blocked.</p>
  <table>${SCENARIOS.map((s) => `<tr><td><code>${s.id}</code></td><td>${s.why}</td></tr>`).join('')}</table>
</div>`);

const receiptPage = (p) => page('Payment successful', `
<div class="card">
  <span class="tag">TEST ONLY</span>
  <h1>Payment successful</h1>
  <p class="muted">Paid ₹${p.amount / 100} as ${p.notes.name} (${p.email}, ${p.contact})</p>
  <p>Payment ID<br><span class="big">${p.id}</span></p>
  <a class="btn" href="/receipt/${p.id}.pdf" download="receipt-${p.id}.pdf">Download receipt (PDF)</a>
  <p class="muted" style="margin-top:18px">Copy the Payment ID, download the receipt, then go back to the registration form.</p>
</div>`);

const startFakeRazorpay = ({ port = 3003, keyId, keySecret }) => {
    const payments = new Map(SCENARIOS.map((s) => [s.id, payment(s.id, s.p)]));
    const expectedAuth = 'Basic ' + Buffer.from(`${keyId}:${keySecret}`).toString('base64');

    http.createServer((req, res) => {
        const url = new URL(req.url, 'http://localhost');
        const send = (status, body, type = 'application/json') => {
            res.writeHead(status, { 'Content-Type': type });
            res.end(typeof body === 'string' || Buffer.isBuffer(body) ? body : JSON.stringify(body));
        };

        // The Payments API, as the real server uses it
        const api = url.pathname.match(/^\/v1\/payments\/([^/]+)$/);
        if (api && req.method === 'GET') {
            if (req.headers.authorization !== expectedAuth) {
                return send(401, { error: { code: 'BAD_REQUEST_ERROR', description: 'Authentication failed' } });
            }
            const p = payments.get(decodeURIComponent(api[1]));
            return p ? send(200, p) : send(400, { error: { code: 'BAD_REQUEST_ERROR', description: 'The id provided does not exist' } });
        }

        if (url.pathname === '/pay' && req.method === 'GET') return send(200, checkoutPage(), 'text/html; charset=utf-8');

        if (url.pathname === '/pay' && req.method === 'POST') {
            let raw = '';
            req.on('data', (c) => { raw += c; if (raw.length > 10000) req.destroy(); });
            req.on('end', () => {
                const f = new URLSearchParams(raw);
                const digits = (f.get('phone') || '').replace(/\D/g, '').slice(-10);
                const p = payment(newId(), {
                    amount: Math.max(1, Math.round(Number(f.get('amount') || 299) * 100)),
                    email: (f.get('email') || '').trim().toLowerCase(),
                    contact: digits ? `+91${digits}` : '',
                    notes: { name: (f.get('name') || '').trim() },
                });
                payments.set(p.id, p);
                console.log(`💳 [fake Razorpay] ${p.id}  ₹${p.amount / 100}  ${p.email}  ${p.contact}`);
                send(200, receiptPage(p), 'text/html; charset=utf-8');
            });
            return undefined;
        }

        const receipt = url.pathname.match(/^\/receipt\/(pay_[A-Za-z0-9]+)\.pdf$/);
        if (receipt && payments.has(receipt[1])) {
            res.writeHead(200, { 'Content-Type': 'application/pdf', 'Content-Disposition': `attachment; filename="receipt-${receipt[1]}.pdf"` });
            return res.end(receiptPdf(payments.get(receipt[1])));
        }

        return send(404, { error: 'Not found' });
    }).listen(port, '127.0.0.1');
};

module.exports = { startFakeRazorpay, payment, receiptPdf, SCENARIOS };
