/**
 * Looks up a payment with Razorpay's Payments API, using the summit's own keys.
 * Razorpay is the source of truth for whether a payment really happened:
 * receipts (PDFs, screenshots) can be edited or belong to someone else.
 *
 * Needs RAZORPAY_KEY_ID and RAZORPAY_KEY_SECRET (Razorpay Dashboard > Settings > API Keys).
 * RAZORPAY_API_BASE is only set by the local test environment (a fake Razorpay).
 */

const { createSlots } = require('../utils/slots');

// Razorpay refuses too many lookups at once (429), so at most 10 run together
const slot = createSlots(10);
const ATTEMPTS = 4;

const apiBase = () => (process.env.RAZORPAY_API_BASE || 'https://api.razorpay.com').replace(/\/$/, '');

const isConfigured = () => Boolean(process.env.RAZORPAY_KEY_ID && process.env.RAZORPAY_KEY_SECRET);

/**
 * The payment entity for this ID, or null when our Razorpay account has no such payment
 * (made-up ID, or a payment made to someone else's account).
 * Throws when Razorpay can't be reached, so the caller can ask the participant to retry.
 */
const fetchPayment = async (paymentId) => {
    for (let attempt = 1; ; attempt++) {
        try {
            return await slot(() => lookUp(paymentId));
        } catch (err) {
            // Busy or a brief network problem: wait a little and try again
            if (attempt >= ATTEMPTS || err.permanent) throw err;
            await new Promise((r) => setTimeout(r, 500 * 2 ** (attempt - 1) + Math.random() * 500));
        }
    }
};

const lookUp = async (paymentId) => {
    const auth = Buffer.from(`${process.env.RAZORPAY_KEY_ID}:${process.env.RAZORPAY_KEY_SECRET}`).toString('base64');
    const res = await fetch(`${apiBase()}/v1/payments/${encodeURIComponent(paymentId)}`, {
        headers: { Authorization: `Basic ${auth}` },
        signal: AbortSignal.timeout(10000),
    });
    // Razorpay answers 400 "The id provided does not exist" for unknown payment IDs
    if (res.status === 400 || res.status === 404) return null;
    if (!res.ok) {
        const err = new Error(`Razorpay API responded ${res.status}`);
        err.permanent = res.status !== 429 && res.status < 500;   // e.g. wrong API keys
        throw err;
    }
    return res.json();
};

module.exports = { isConfigured, fetchPayment };
