const express = require('express');
const router = express.Router();
const crypto = require('crypto');
const User = require('../models/User');
const { generatePassword } = require('../services/emailService');
const { queueCredentialsEmail } = require('../services/emailQueue');
const { checkPayment } = require('../services/paymentCheck');

/**
 * Razorpay Webhook Handler
 * Receives payment confirmation from Razorpay and auto-approves users
 * 
 * Webhook Event: payment.captured
 * Documentation: https://razorpay.com/docs/webhooks/
 */
router.post('/razorpay', express.raw({ type: 'application/json' }), async (req, res) => {
    try {
        // Only Razorpay can send this: without a configured secret and a valid
        // signature anyone could post a fake "payment received" and get an account.
        const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
        if (!webhookSecret) {
            console.error('❌ Razorpay webhook received but RAZORPAY_WEBHOOK_SECRET is not set: ignored');
            return res.status(503).json({ error: 'Webhook not configured' });
        }
        const signature = String(req.headers['x-razorpay-signature'] || '');
        const expectedSignature = crypto.createHmac('sha256', webhookSecret).update(req.body).digest('hex');
        const valid = signature.length === expectedSignature.length &&
            crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expectedSignature));
        if (!valid) {
            console.error('❌ Invalid webhook signature');
            return res.status(400).json({ error: 'Invalid signature' });
        }

        const payload = JSON.parse(req.body.toString());
        console.log('📥 Razorpay webhook received:', payload.event);

        // Only completed payments approve anyone (an "authorized" payment may never be captured)
        if (payload.event === 'payment.captured') {
            const payment = payload.payload.payment.entity;

            const paymentId = payment.id;
            const amount = payment.amount; // Amount in paise
            const email = payment.email;
            const contact = payment.contact;
            const status = payment.status;

            console.log(`💰 Payment ${status}: ${paymentId} | ${email} | ₹${amount / 100}`);

            // Find pending user by email or phone
            const user = await User.findOne({
                $or: [
                    { email: email?.toLowerCase() },
                    { phone: contact }
                ],
                verificationStatus: 'pending'
            });

            if (!user) {
                console.warn(`⚠️ No pending user found for email: ${email} or phone: ${contact}`);
                // Still return 200 to acknowledge webhook
                return res.status(200).json({
                    received: true,
                    message: 'No matching pending user found'
                });
            }

            // Check if payment already processed
            if (user.razorpayPaymentId === paymentId) {
                console.log(`⚠️ Payment ${paymentId} already processed for user ${user.email}`);
                return res.status(200).json({ received: true, message: 'Already processed' });
            }

            // Same rules as registration: full fee, not refunded, paid by this person,
            // and not already used by someone else
            const verdict = checkPayment(payment, { email: user.email, universityEmail: user.universityEmail, phone: user.phone }, {
                feeRupees: parseInt(process.env.REGISTRATION_FEE) || 299,
            });
            const usedElsewhere = await User.exists({ razorpayPaymentId: paymentId, _id: { $ne: user._id } });
            if (!verdict.ok || usedElsewhere) {
                console.warn(`⚠️ Payment ${paymentId} not accepted for ${user.email}: ${usedElsewhere ? 'ALREADY_USED' : verdict.code}`);
                return res.status(200).json({ received: true, message: 'Payment not accepted' });
            }

            // Auto-approve user
            const password = generatePassword();

            user.password = password;
            user.verificationStatus = 'approved';
            user.paymentStatus = 'completed';
            user.razorpayPaymentId = paymentId;
            user.razorpayOrderId = payment.order_id || null;
            user.paymentAmount = amount / 100; // Convert paise to rupees
            user.verifiedAt = new Date();
            user.credentialsEmailQueuedAt = new Date();

            await user.save();

            // Emailed in the background, so Razorpay gets its answer in time
            queueCredentialsEmail(user, password);

            console.log(`✅ User auto-approved: ${user.name} (${user.email})`);

            return res.status(200).json({
                received: true,
                message: 'User approved and credentials sent',
                userId: user._id
            });
        }

        // Handle payment.failed event
        if (payload.event === 'payment.failed') {
            const payment = payload.payload.payment.entity;
            console.log(`❌ Payment failed: ${payment.id} | ${payment.email}`);

            // Optionally: Send payment failure notification
            // You can implement this later if needed
        }

        // Acknowledge all other events
        res.status(200).json({ received: true });

    } catch (error) {
        console.error('❌ Webhook processing error:', error);
        // Return 200 even on error to prevent Razorpay from retrying
        // Log the error for manual investigation
        res.status(200).json({ received: true, error: error.message });
    }
});

module.exports = router;
