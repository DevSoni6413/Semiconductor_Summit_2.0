const crypto = require('crypto');
const express = require('express');
const bcrypt = require('bcryptjs');
const rateLimit = require('express-rate-limit');
const router = express.Router();
const User = require('../models/User');
const { generateToken, authenticate } = require('../middleware/auth');
const { emailReady, sendPasswordResetEmail } = require('../services/emailService');

const RESET_VALID_MINUTES = 30;
const RESET_RESEND_AFTER_MS = 2 * 60 * 1000;   // one reset email per account every 2 minutes
const RESET_FIELDS = '+resetPasswordHash +resetPasswordExpires +resetRequestedAt';
const clearReset = { $unset: { resetPasswordHash: 1, resetPasswordExpires: 1, resetRequestedAt: 1 } };

/** Random, easy-to-type password: three groups of four, e.g. Hk7m-Qp2r-Wz9d */
const temporaryPassword = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789';
    const group = () => Array.from({ length: 4 }, () => chars[crypto.randomInt(chars.length)]).join('');
    for (;;) {
        const pw = `${group()}-${group()}-${group()}`;
        if (/[A-Z]/.test(pw) && /[a-z]/.test(pw) && /\d/.test(pw)) return pw;
    }
};

// At most 5 reset requests per 15 minutes from one computer
const forgotLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 5,
    message: { error: 'Too many password reset requests. Please try again in 15 minutes.' },
    standardHeaders: true,
    legacyHeaders: false,
});

// Login
router.post('/login', async (req, res) => {
    try {
        const { email, password } = req.body;

        if (!email || !password) {
            return res.status(400).json({ error: 'Email and password are required' });
        }

        const user = await User.findOne({ email: String(email).toLowerCase() }).select(RESET_FIELDS);
        if (!user) {
            return res.status(401).json({ error: 'Invalid email or password' });
        }

        const isMatch = await user.comparePassword(password);
        const hasReset = Boolean(user.resetPasswordHash);
        if (isMatch) {
            // Remembered the password after all: the emailed one stops working
            if (hasReset) await User.updateOne({ _id: user._id }, clearReset);
        } else {
            // Signing in with an emailed temporary password (once, before it expires)
            const resetUsable = hasReset && user.resetPasswordExpires > new Date()
                && await bcrypt.compare(password, user.resetPasswordHash);
            if (!resetUsable) {
                return res.status(401).json({ error: 'Invalid email or password' });
            }
            user.password = password;            // hashed by the model before saving
            user.mustChangePassword = true;      // they choose their own password next
            user.resetPasswordHash = undefined;
            user.resetPasswordExpires = undefined;
            user.resetRequestedAt = undefined;
            await user.save();
            console.log(`🔐 Signed in with an emailed temporary password: ${user.email}`);
        }

        // Generate JWT token
        const token = generateToken(user._id);

        // Return user data + token
        const userData = user.toJSON();
        userData.token = token;
        res.json(userData);
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Validate Token
router.get('/validate', authenticate, async (req, res) => {
    try {
        res.json(req.user);
    } catch (error) {
        console.error('Auth validate error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// There is deliberately no sign-up here. Participants register through
// POST /api/register, which checks their Razorpay payment first; faculty and
// coordinators are created with the account tool (npm run account). An older
// POST /api/auth/register created participant accounts without any payment.

// Forgot Password (Public): emails a temporary password to the account's own
// email address. Only someone who can read that inbox can use it. It works once,
// for RESET_VALID_MINUTES, and the current password keeps working meanwhile, so
// a request for someone else's email cannot lock them out. The reply is the same
// whether or not the email has an account, so it reveals nothing.
router.post('/forgot-password', forgotLimiter, async (req, res) => {
    const SAFE_MESSAGE = `If an account exists for that email, we have sent a temporary password to it. It works for ${RESET_VALID_MINUTES} minutes.`;
    try {
        const email = String(req.body.email || '').trim().toLowerCase();
        if (!/^\S+@\S+\.\S+$/.test(email)) {
            return res.status(400).json({ error: 'Please enter a valid email address.' });
        }
        if (!emailReady()) {
            return res.status(503).json({
                error: 'Password reset by email is not available right now. Please contact the organisers.',
                code: 'EMAIL_NOT_CONFIGURED',
            });
        }

        const user = await User.findOne({ email }).select(RESET_FIELDS);
        if (!user) return res.json({ message: SAFE_MESSAGE });

        // Don't flood someone's inbox: one email per account every 2 minutes
        if (user.resetRequestedAt && Date.now() - user.resetRequestedAt.getTime() < RESET_RESEND_AFTER_MS) {
            return res.json({ message: SAFE_MESSAGE });
        }

        const temp = temporaryPassword();
        await User.updateOne({ _id: user._id }, {
            resetPasswordHash: await bcrypt.hash(temp, 10),
            resetPasswordExpires: new Date(Date.now() + RESET_VALID_MINUTES * 60 * 1000),
            resetRequestedAt: new Date(),
        });

        const sent = await sendPasswordResetEmail(user, temp, RESET_VALID_MINUTES);
        if (!sent) {
            await User.updateOne({ _id: user._id }, clearReset);
            return res.status(502).json({ error: 'We could not send the email right now. Please try again in a few minutes.' });
        }
        res.json({ message: SAFE_MESSAGE });
    } catch (error) {
        console.error('Forgot password error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

// Change Password (Authenticated) — enforces mustChangePassword after first login
router.put('/change-password', authenticate, async (req, res) => {
    try {
        const { newPassword } = req.body;
        if (!newPassword || newPassword.length < 8) {
            return res.status(400).json({ error: 'Password must be at least 8 characters' });
        }
        const user = await User.findById(req.user._id);
        if (!user) return res.status(404).json({ error: 'User not found' });

        user.password = newPassword;
        user.mustChangePassword = false;
        await user.save();
        await User.updateOne({ _id: user._id }, clearReset);

        console.log(`🔑 User changed password: ${user.email}`);
        res.json({ message: 'Password changed successfully' });
    } catch (error) {
        console.error('Change password error:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

module.exports = router;
