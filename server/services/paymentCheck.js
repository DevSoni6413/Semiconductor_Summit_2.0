/**
 * Decides whether a Razorpay payment can pay for THIS participant's registration.
 * Pure function (no database, no network) so every rule is easy to test.
 *
 * Rules, each closing a loophole:
 *   NOT_FOUND        made-up payment ID, or paid to a different Razorpay account
 *   NOT_CAPTURED     payment failed, or was only authorised and never completed
 *   REFUNDED         paid, then refunded (fully or partly)
 *   WRONG_CURRENCY   not paid in rupees
 *   AMOUNT_TOO_LOW   paid less than the registration fee (e.g. ₹1)
 *   TOO_OLD          an old payment, e.g. last year's, made before registration opened
 *   NOT_YOUR_PAYMENT paid with an email and a phone number that match none of the
 *                    registrant's (personal email, university email, phone):
 *                    someone else's receipt
 * (A payment already used by another registration is checked against the database
 *  by the caller, and the database also refuses duplicates.)
 */

const lastTenDigits = (value) => String(value || '').replace(/\D/g, '').slice(-10);
const normaliseEmail = (value) => String(value || '').trim().toLowerCase();

const MESSAGES = {
    NOT_FOUND: 'We couldn’t find this payment in the summit’s Razorpay account. Check the Payment ID (it starts with pay_) from your own payment receipt email.',
    NOT_CAPTURED: 'This payment wasn’t completed. Please pay the registration fee again; if money was deducted, Razorpay refunds failed payments automatically.',
    REFUNDED: 'This payment has been refunded, so it can’t be used to register.',
    WRONG_CURRENCY: 'This payment wasn’t made in Indian rupees. Please pay using the summit’s payment page.',
    AMOUNT_TOO_LOW: 'This payment is less than the registration fee. Please pay the full fee using the summit’s payment page.',
    TOO_OLD: 'This payment was made before registration opened, so it can’t be used for this summit.',
    NOT_YOUR_PAYMENT: 'This payment was made with a different email address and phone number than the ones in your form. Use the Payment ID from your own payment, made with your personal email, university email or phone number from this form. If someone else paid for you, contact the organisers.',
    ALREADY_USED: 'This Payment ID has already been used for another registration. Each payment can register only one person.',
    UNAVAILABLE: 'We couldn’t check your payment with Razorpay right now. Please try again in a few minutes. Your payment is safe.',
    NOT_CONFIGURED: 'Payment checking isn’t set up yet, so registrations can’t be accepted. Please contact the organisers.',
};

/**
 * @param payment     Razorpay payment entity (or null when Razorpay has no such payment)
 * @param registrant  { email, universityEmail?, phone } from the registration form
 * @param options     { feeRupees, notBefore?: Date }
 * @returns { ok: true } or { ok: false, code, message }
 */
const checkPayment = (payment, registrant, { feeRupees, notBefore } = {}) => {
    const fail = (code) => ({ ok: false, code, message: MESSAGES[code] });

    if (!payment || payment.entity && payment.entity !== 'payment') return fail('NOT_FOUND');
    if (payment.status !== 'captured') {
        return fail(payment.status === 'refunded' ? 'REFUNDED' : 'NOT_CAPTURED');
    }
    if (Number(payment.amount_refunded) > 0 || payment.refund_status) return fail('REFUNDED');
    if (String(payment.currency || '').toUpperCase() !== 'INR') return fail('WRONG_CURRENCY');
    if (!(Number(payment.amount) >= Math.round(Number(feeRupees) * 100))) return fail('AMOUNT_TOO_LOW');
    if (notBefore && Number(payment.created_at) * 1000 < notBefore.getTime()) return fail('TOO_OLD');

    // The payment must have been made by the person registering
    const payerEmail = normaliseEmail(payment.email);
    const emailMatches = payerEmail !== '' && [registrant.email, registrant.universityEmail]
        .some((own) => normaliseEmail(own) === payerEmail);
    const payerPhone = lastTenDigits(payment.contact);
    const phoneMatches = payerPhone.length === 10 && payerPhone === lastTenDigits(registrant.phone);
    if (!emailMatches && !phoneMatches) return fail('NOT_YOUR_PAYMENT');

    return { ok: true };
};

module.exports = { checkPayment, MESSAGES, lastTenDigits, normaliseEmail };
