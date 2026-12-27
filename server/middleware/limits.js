/**
 * Request limits that are safe for a campus.
 *
 * Everyone on the college Wi-Fi reaches the server from the same IP address, so a
 * small limit per IP would lock out hundreds of students (and the faculty) at once.
 * Strict limits are therefore counted per account (IP + email, or signed-in user),
 * and the limits per IP are high: they only stop someone flooding the server.
 */
const fs = require('fs');
const jwt = require('jsonwebtoken');
const { rateLimit, ipKeyGenerator } = require('express-rate-limit');
const { JWT_SECRET } = require('./auth');

const WINDOW_MS = 15 * 60 * 1000;
const ipOf = (req) => ipKeyGenerator(req.ip || '');
const emailOf = (req) => String(req.body?.email || '').trim().toLowerCase().slice(0, 200);
const ipAndEmail = (req) => `${ipOf(req)}|${emailOf(req)}`;

/** The signed-in user's id, only if the token is genuine. */
const userIdOf = (req) => {
    const header = req.headers.authorization || '';
    if (!header.startsWith('Bearer ')) return null;
    try { return jwt.verify(header.slice(7), JWT_SECRET).id; } catch { return null; }
};

const limiter = (max, error, options = {}) => rateLimit({
    windowMs: WINDOW_MS, max, message: { error }, standardHeaders: true, legacyHeaders: false,
    keyGenerator: ipOf, ...options,
});

// Everything under /api: 1000 per signed-in user, 20000 per network for visitors
const apiLimiter = limiter(
    (req) => (req.limitUserId ? 1000 : 20000),
    'Too many requests, please try again in a few minutes.',
    {
        keyGenerator: (req) => {
            req.limitUserId = userIdOf(req);
            return req.limitUserId ? `user:${req.limitUserId}` : ipOf(req);
        },
    });

// Sign-in: 20 wrong tries per account, 1000 failures per network
const AUTH_MESSAGE = 'Too many authentication attempts, please try again in 15 minutes.';
const loginLimiter = limiter(20, AUTH_MESSAGE, { keyGenerator: ipAndEmail, skipSuccessfulRequests: true });
const authNetworkLimiter = limiter(1000, AUTH_MESSAGE, { skipSuccessfulRequests: true });

// Forgot password: 5 per account, 200 per network
const FORGOT_MESSAGE = 'Too many password reset requests. Please try again in 15 minutes.';
const forgotLimiters = [limiter(200, FORGOT_MESSAGE), limiter(5, FORGOT_MESSAGE, { keyGenerator: ipAndEmail })];

// Registration: 10 failed tries per email, 2000 failures per network. The first runs
// after the form is read (the email is inside it), the second before the upload.
const REGISTER_MESSAGE = 'Too many registration attempts. Please wait 15 minutes and try again.';
const registerLimiter = limiter(10, REGISTER_MESSAGE, {
    keyGenerator: ipAndEmail,
    skipSuccessfulRequests: true,
    handler: (req, res) => {
        if (req.file?.path) fs.unlink(req.file.path, () => {});   // refused: don't keep the receipt
        res.status(429).json({ error: REGISTER_MESSAGE });
    },
});
const registerNetworkLimiter = limiter(2000, REGISTER_MESSAGE, { skipSuccessfulRequests: true });

// Contact form: 5 per sender, 100 per network
const CONTACT_MESSAGE = 'Too many messages sent. Please wait 15 minutes before trying again.';
const contactLimiters = [limiter(100, CONTACT_MESSAGE), limiter(5, CONTACT_MESSAGE, { keyGenerator: ipAndEmail })];

// Faculty sign-up with Google: 100 per network (nothing is emailed until Google confirms)
const facultySignupLimiter = limiter(100, 'Too many tries. Please wait 15 minutes and try again.');

module.exports = {
    apiLimiter, loginLimiter, authNetworkLimiter, forgotLimiters,
    registerLimiter, registerNetworkLimiter, contactLimiters, facultySignupLimiter,
};
