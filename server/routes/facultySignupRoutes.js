/**
 * Faculty sign-up: no events, no payment, and nobody has to approve it.
 *
 * The person signs in with Google on Google's own page, so this site never sees their
 * Google password, and typing someone else's address does nothing (no email is sent).
 * Google then gives a signed token that proves whose account it is. It must be a college
 * (Google Workspace) account, on the faculty domain, and not a student's address.
 */
const express = require('express');
const router = express.Router();
const { google } = require('googleapis');
const User = require('../models/User');
const { facultySignupLimiter } = require('../middleware/limits');
const { sendStaffWelcomeEmail } = require('../services/emailService');

const DOMAIN = 'charusat.ac.in';
// Shared mailboxes, which students may be able to open
const NOT_PEOPLE = ['semisummit.ec@charusat.ac.in', String(process.env.EMAIL_USER || '').toLowerCase()];
const HAS_ACCOUNT = 'This email already has an account. Please sign in, or use Forgot Password on the sign-in page.';

// The website's Google client ID (Google Cloud > Google Auth Platform > Clients). It is public.
const DEFAULT_CLIENT_ID = '477074137858-vc0bsuh927ulqlpavcu40jhk45vdujbf.apps.googleusercontent.com';
const clientId = () => (process.env.GOOGLE_CLIENT_ID || DEFAULT_CLIENT_ID).trim();
const isOpen = () => process.env.REGISTRATION_OPEN === 'true' && Boolean(clientId());
const googleClient = new google.auth.OAuth2();

/** Student addresses start with a roll number: 22ec048@, d22ec048@ */
const isFacultyEmail = (email) => {
    const [name, domain, extra] = String(email).toLowerCase().split('@');
    return !extra && domain === DOMAIN && Boolean(name)
        && !/^[a-z]{0,3}\d{2}[a-z]{2,}\d+/.test(name)
        && !NOT_PEOPLE.includes(`${name}@${domain}`);
};

/** The person Google says this is, or null if the token isn't genuine. */
const readGoogleToken = async (credential) => {
    if (typeof credential !== 'string' || credential.length > 5000) return null;
    try {
        // Checks Google's signature, that it was made for this site, and that it hasn't expired
        const ticket = await googleClient.verifyIdToken({ idToken: credential, audience: clientId() });
        const person = ticket.getPayload();
        return { name: person.name, email: String(person.email || '').toLowerCase(), college: person.email_verified === true && Boolean(person.hd) };
    } catch {
        return null;
    }
};

// What the page needs for the Google button (the client ID is public)
router.get('/', (req, res) => res.json({ open: isOpen(), clientId: isOpen() ? clientId() : '' }));

// Without a password: only says who it is. With one: creates the account.
router.post('/', facultySignupLimiter, async (req, res) => {
    try {
        if (!isOpen()) return res.status(403).json({ error: 'Faculty sign-up is not open yet.' });

        const person = await readGoogleToken(req.body.credential);
        if (!person) return res.status(401).json({ error: 'Google could not confirm this sign-in. Please try again.' });
        if (!person.college || !isFacultyEmail(person.email)) {
            return res.status(403).json({
                error: `${person.email || 'This account'} is not a faculty account. Use your own @${DOMAIN} faculty account. Students register as participants.`,
            });
        }
        if (await User.exists({ email: person.email })) return res.status(409).json({ error: HAS_ACCOUNT });

        const name = String(person.name || person.email.split('@')[0]).trim().slice(0, 100);
        const { password } = req.body;
        if (password === undefined) return res.json({ name, email: person.email });
        if (typeof password !== 'string' || password.length < 8 || password.length > 72) {
            return res.status(400).json({ error: 'Your password must be 8 to 72 characters.' });
        }

        const user = await User.create({
            name,
            email: person.email,
            password,   // hashed by the model before saving
            role: 'faculty',
            college: 'CHARUSAT',
            verificationStatus: 'approved',
            paymentStatus: 'completed',
            verifiedAt: new Date(),
        });
        console.log(`👤 Faculty signed up with Google: ${user.email}`);
        sendStaffWelcomeEmail(user).catch((err) => console.error('Faculty welcome email failed:', err.message));
        res.status(201).json({ name, email: user.email });
    } catch (error) {
        if (error.code === 11000) return res.status(409).json({ error: HAS_ACCOUNT });
        console.error('Faculty sign-up error:', error);
        res.status(500).json({ error: 'Could not create the account. Please try again.' });
    }
});

module.exports = router;
