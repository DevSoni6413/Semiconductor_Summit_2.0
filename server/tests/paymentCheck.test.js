/**
 * Every way a participant might try to register without paying for themselves.
 * Run: cd server && npx jest tests/paymentCheck.test.js
 */
const { checkPayment } = require('../services/paymentCheck');

const me = { email: 'riya.patel@gmail.com', phone: '9876543210' };
const options = { feeRupees: 299, notBefore: new Date('2026-01-01T00:00:00Z') };

// A genuine payment: captured, full fee, in rupees, recent, paid by Riya
const genuine = (changes = {}) => ({
    id: 'pay_RealPayment001',
    entity: 'payment',
    amount: 29900,
    currency: 'INR',
    status: 'captured',
    amount_refunded: 0,
    refund_status: null,
    email: 'riya.patel@gmail.com',
    contact: '+919876543210',
    created_at: Math.floor(Date.UTC(2027, 0, 15) / 1000),
    ...changes,
});

describe('a genuine payment', () => {
    test('is accepted', () => {
        expect(checkPayment(genuine(), me, options)).toEqual({ ok: true });
    });

    test('is accepted when only the email matches (paid from another phone)', () => {
        expect(checkPayment(genuine({ contact: '+919000000001' }), me, options).ok).toBe(true);
    });

    test('is accepted when only the phone matches (paid with another email)', () => {
        expect(checkPayment(genuine({ email: 'riya.other@gmail.com' }), me, options).ok).toBe(true);
    });

    test('ignores email case and spaces', () => {
        expect(checkPayment(genuine({ email: '  Riya.Patel@GMAIL.com ', contact: '' }), me, options).ok).toBe(true);
    });

    test('ignores phone formatting (+91, spaces, dashes)', () => {
        expect(checkPayment(genuine({ email: '', contact: '+91 98765-43210' }), me, options).ok).toBe(true);
        expect(checkPayment(genuine({ email: '' }), { ...me, phone: '+91 98765 43210' }, options).ok).toBe(true);
    });

    test('is accepted when paid with the university email (and another phone)', () => {
        const meWithUni = { ...me, universityEmail: '22ec045@charusat.edu.in' };
        const paid = genuine({ email: '22EC045@charusat.edu.in', contact: '+919000000001' });
        expect(checkPayment(paid, meWithUni, options).ok).toBe(true);
    });

    test('a payment above the fee is fine', () => {
        expect(checkPayment(genuine({ amount: 50000 }), me, options).ok).toBe(true);
    });
});

describe('loopholes that must be rejected', () => {
    test('someone else’s receipt: a friend’s payment', () => {
        const friends = genuine({ email: 'friend@gmail.com', contact: '+919123456789' });
        expect(checkPayment(friends, me, options).code).toBe('NOT_YOUR_PAYMENT');
    });

    test('a friend’s payment is still rejected when the form has a university email', () => {
        const meWithUni = { ...me, universityEmail: '22ec045@charusat.edu.in' };
        const friends = genuine({ email: '22ec099@charusat.edu.in', contact: '+919123456789' });
        expect(checkPayment(friends, meWithUni, options).code).toBe('NOT_YOUR_PAYMENT');
    });

    test('an empty university email never matches a payment with no email', () => {
        const meNoUni = { ...me, universityEmail: '' };
        expect(checkPayment(genuine({ email: '', contact: '+919123456789' }), meNoUni, options).code).toBe('NOT_YOUR_PAYMENT');
    });

    test('a payment with no payer details at all', () => {
        expect(checkPayment(genuine({ email: '', contact: '' }), me, options).code).toBe('NOT_YOUR_PAYMENT');
    });

    test('a short phone number can’t match by accident', () => {
        expect(checkPayment(genuine({ email: '', contact: '+9143210' }), { ...me, phone: '43210' }, options).code).toBe('NOT_YOUR_PAYMENT');
    });

    test('a made-up Payment ID (Razorpay has no such payment)', () => {
        expect(checkPayment(null, me, options).code).toBe('NOT_FOUND');
    });

    test('something that is not a payment', () => {
        expect(checkPayment({ entity: 'order', id: 'order_X' }, me, options).code).toBe('NOT_FOUND');
    });

    test('a failed payment', () => {
        expect(checkPayment(genuine({ status: 'failed' }), me, options).code).toBe('NOT_CAPTURED');
    });

    test('a payment that was only authorised, never completed', () => {
        expect(checkPayment(genuine({ status: 'authorized' }), me, options).code).toBe('NOT_CAPTURED');
    });

    test('a refunded payment', () => {
        expect(checkPayment(genuine({ status: 'refunded' }), me, options).code).toBe('REFUNDED');
    });

    test('a partly refunded payment', () => {
        expect(checkPayment(genuine({ amount_refunded: 20000, refund_status: 'partial' }), me, options).code).toBe('REFUNDED');
    });

    test('paying only ₹1', () => {
        expect(checkPayment(genuine({ amount: 100 }), me, options).code).toBe('AMOUNT_TOO_LOW');
    });

    test('paying ₹298.99', () => {
        expect(checkPayment(genuine({ amount: 29899 }), me, options).code).toBe('AMOUNT_TOO_LOW');
    });

    test('paying in another currency', () => {
        expect(checkPayment(genuine({ currency: 'USD' }), me, options).code).toBe('WRONG_CURRENCY');
    });

    test('reusing last year’s payment', () => {
        const old = genuine({ created_at: Math.floor(Date.UTC(2025, 2, 10) / 1000) });
        expect(checkPayment(old, me, options).code).toBe('TOO_OLD');
    });

    test('every rejection explains itself to the participant', () => {
        const result = checkPayment(genuine({ email: 'x@y.z', contact: '' }), me, options);
        expect(result.ok).toBe(false);
        expect(result.message).toMatch(/your own payment/i);
    });
});

describe('settings', () => {
    test('without a start date, older payments are allowed', () => {
        const old = genuine({ created_at: Math.floor(Date.UTC(2025, 2, 10) / 1000) });
        expect(checkPayment(old, me, { feeRupees: 299 }).ok).toBe(true);
    });

    test('the fee comes from the settings', () => {
        expect(checkPayment(genuine({ amount: 29900 }), me, { feeRupees: 400 }).code).toBe('AMOUNT_TOO_LOW');
        expect(checkPayment(genuine({ amount: 40000 }), me, { feeRupees: 400 }).ok).toBe(true);
    });
});
