require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');
const mongoSanitize = require('express-mongo-sanitize');
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const pdfParse = require('pdf-parse');

// Utilities
const logger = require('./utils/logger');

// MongoDB connection
const connectDB = require('./config/database');

// Models
const User = require('./models/User');
const Event = require('./models/Event');

// Services
const { generatePassword, sendCredentialsEmail, verifyEmailTransporter } = require('./services/emailService');
const { authenticate, authorize } = require('./middleware/auth');
const razorpay = require('./services/razorpayService');
const { checkPayment, MESSAGES: PAYMENT_MESSAGES } = require('./services/paymentCheck');

// Route files
const authRoutes = require('./routes/authRoutes');
const userRoutes = require('./routes/userRoutes');
const participantRoutes = require('./routes/participantRoutes');
const eventRoutes = require('./routes/eventRoutes');
const announcementRoutes = require('./routes/announcementRoutes');
const galleryRoutes = require('./routes/galleryRoutes');
const uploadRoutes = require('./routes/uploadRoutes');
const webhookRoutes = require('./routes/webhookRoutes');
const contactRoutes = require('./routes/contactRoutes');

const app = express();
const PORT = process.env.PORT || 5000;

// Trust Render/Heroku/etc reverse proxy — required for rate-limiting and IP detection
// Without this, express-rate-limit throws ERR_ERL_UNEXPECTED_X_FORWARDED_FOR
app.set('trust proxy', 1);

// Connect to MongoDB
connectDB();

// ==========================================
// SECURITY MIDDLEWARE
// ==========================================

// Security headers - Protect against XSS, clickjacking, etc.
app.use(helmet({
    contentSecurityPolicy: {
        directives: {
            defaultSrc: ["'self'"],
            scriptSrc: ["'self'", "'unsafe-inline'"],
            styleSrc: ["'self'", "'unsafe-inline'"],
            imgSrc: ["'self'", "data:", "https:", "blob:"],
            connectSrc: ["'self'", "https://api.cloudinary.com"],
            fontSrc: ["'self'", "data:"],
            objectSrc: ["'none'"],
            mediaSrc: ["'self'"],
            frameSrc: ["'none'"]
        }
    },
    crossOriginEmbedderPolicy: false,
    crossOriginResourcePolicy: { policy: "cross-origin" }
}));

// Sanitize data against NoSQL injection
app.use(mongoSanitize());

// CORS configuration - Allow multiple origins
const allowedOrigins = [
    'http://localhost:5173',
    'http://localhost:5174',
    'https://semicon-summit-2-0.vercel.app',
    'https://semiconsummit.vercel.app',
    'https://semisummit2026.charusat.ac.in',
    'http://semisummit2026.charusat.ac.in',
    process.env.CORS_ORIGIN
].filter(Boolean);

app.use(cors({
    origin: function (origin, callback) {
        // Allow requests with no origin (like mobile apps or curl requests)
        if (!origin) return callback(null, true);

        // Check if the origin is in the allowed list
        if (allowedOrigins.indexOf(origin) !== -1) {
            callback(null, true);
        } else {
            callback(new Error('Not allowed by CORS'));
        }
    },
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With'],
    exposedHeaders: ['Content-Range', 'X-Content-Range'],
    maxAge: 86400 // 24 hours
}));

// Rate limiting for authentication endpoints
const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 20, // 20 requests per window per IP
    message: { error: 'Too many authentication attempts, please try again in 15 minutes.' },
    standardHeaders: true,
    legacyHeaders: false,
    skipSuccessfulRequests: true // Don't count successful logins
});

// Rate limiting for general API
const apiLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100, // 100 requests per window per IP
    message: { error: 'Too many requests, please try again later.' },
    standardHeaders: true,
    legacyHeaders: false
});

// Webhook routes (must be before express.json() to handle raw body)
app.use('/api/webhooks', webhookRoutes);

// Body parsing with size limit
app.use(express.json({ limit: '10mb' }));

// Static uploads
const uploadsDir = path.join(__dirname, 'uploads');
app.use('/uploads', express.static(uploadsDir));

// Ensure uploads directories exist
const paymentsDir = path.join(uploadsDir, 'payments');
const receiptsDir = path.join(uploadsDir, 'receipts');
[uploadsDir, paymentsDir, receiptsDir].forEach(dir => {
    if (!fs.existsSync(dir)) {
        fs.mkdirSync(dir, { recursive: true });
    }
});

// ==========================================
// MOUNT ROUTE FILES
// ==========================================
app.use('/api/auth', authLimiter, authRoutes); // Rate limit auth routes
app.use('/api', apiLimiter); // Rate limit all other API routes
app.use('/api/users', userRoutes);
app.use('/api/participants', participantRoutes);
app.use('/api/events', eventRoutes);
app.use('/api/announcements', announcementRoutes);
app.use('/api/gallery', galleryRoutes);
app.use('/api/uploads', uploadRoutes);
app.use('/api/contact', contactRoutes);

// ==========================================
// PUBLIC REGISTRATION (kept inline for PDF receipt handling)
// ==========================================
const receiptStorage = multer.diskStorage({
    destination: (req, file, cb) => {
        if (!fs.existsSync(receiptsDir)) {
            fs.mkdirSync(receiptsDir, { recursive: true });
        }
        cb(null, receiptsDir);
    },
    filename: (req, file, cb) => {
        const uniqueSuffix = Date.now() + '-' + Math.round(Math.random() * 1E9);
        cb(null, 'receipt-' + uniqueSuffix + path.extname(file.originalname));
    }
});

const uploadReceipt = multer({
    storage: receiptStorage,
    limits: { fileSize: 10 * 1024 * 1024 }, // raised to 10MB to accommodate image screenshots
    fileFilter: (req, file, cb) => {
        // Accept PDF or image (JPEG, PNG, WEBP) — students may screenshot their Razorpay receipt
        if (file.mimetype === 'application/pdf' || file.mimetype.startsWith('image/')) {
            cb(null, true);
        } else {
            cb(new Error('Only PDF files or image screenshots are allowed'));
        }
    }
});

// At most 10 failed registration attempts per 15 minutes from one address:
// stops anyone from guessing payment IDs or hammering the Razorpay check
const registerLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 10,
    skipSuccessfulRequests: true,
    message: { error: 'Too many registration attempts. Please wait 15 minutes and try again.' },
    standardHeaders: true,
    legacyHeaders: false,
});

app.post('/api/register', registerLimiter, uploadReceipt.single('pdfReceipt'), async (req, res) => {
    // ── REGISTRATION CLOSED ──────────────────────────────────
    // Closed on the live server. Only the local test environment (npm run test-env)
    // sets REGISTRATION_OPEN=true so the full flow can be tried against a test database.
    if (process.env.REGISTRATION_OPEN !== 'true') {
        return res.status(403).json({ error: 'Registration is now closed. No new registrations are being accepted.' });
    }

    try {
        const { name, email, phone, college, department, selectedEvents, paymentAmount, paymentId,
            studentId, universityEmail, yearOfStudy, eventChoices, gender } = req.body;
        const pdfFile = req.file;
        // Rejected registrations don't keep their uploaded receipt
        const removeUpload = () => { if (pdfFile?.path) { try { fs.unlinkSync(pdfFile.path); } catch (_) { } } };

        if (!name || !email || !phone) {
            return res.status(400).json({ error: 'Name, email, and phone are required' });
        }

        if (!paymentId) {
            return res.status(400).json({ error: 'Payment ID is required' });
        }

        const normalizedPaymentId = paymentId.trim();

        if (!/^pay_[A-Za-z0-9]+$/.test(normalizedPaymentId)) {
            return res.status(400).json({ error: 'Invalid Payment ID format. Please enter the ID starting with "pay_".' });
        }

        if (!pdfFile) {
            return res.status(400).json({ error: 'PDF receipt is required' });
        }

        const existingUser = await User.findOne({ email: email.toLowerCase() });
        if (existingUser) {
            removeUpload();
            return res.status(400).json({ error: 'Email already registered. If you have already submitted, please wait for payment confirmation.' });
        }

        const existingPayment = await User.findOne({ razorpayPaymentId: normalizedPaymentId });
        if (existingPayment) {
            removeUpload();
            logger.warn('Registration rejected: payment already used', { paymentId: normalizedPaymentId });
            return res.status(400).json({ error: PAYMENT_MESSAGES.ALREADY_USED, code: 'ALREADY_USED' });
        }

        // ── Verify the payment with Razorpay itself ──────────────
        // Receipts can be edited or belong to someone else; Razorpay can't be fooled.
        // The payment must exist in the summit's account, be captured and not refunded,
        // cover the fee, be recent, and have been paid with this person's email or phone.
        if (!razorpay.isConfigured()) {
            logger.error('Registration attempted but RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET are not set');
            removeUpload();
            return res.status(503).json({ error: PAYMENT_MESSAGES.NOT_CONFIGURED, code: 'NOT_CONFIGURED' });
        }
        let payment;
        try {
            payment = await razorpay.fetchPayment(normalizedPaymentId);
        } catch (lookupError) {
            logger.error('Razorpay payment lookup failed', { error: lookupError.message, paymentId: normalizedPaymentId });
            removeUpload();
            return res.status(503).json({ error: PAYMENT_MESSAGES.UNAVAILABLE, code: 'UNAVAILABLE' });
        }
        const notBefore = process.env.PAYMENTS_NOT_BEFORE ? new Date(process.env.PAYMENTS_NOT_BEFORE) : null;
        const verdict = checkPayment(payment, { email, universityEmail, phone }, {
            feeRupees: parseInt(process.env.REGISTRATION_FEE) || 299,
            notBefore: notBefore && !Number.isNaN(notBefore.getTime()) ? notBefore : null,
        });
        if (!verdict.ok) {
            logger.warn('Registration rejected: payment check failed', { code: verdict.code, paymentId: normalizedPaymentId });
            removeUpload();
            return res.status(400).json({ error: verdict.message, code: verdict.code });
        }

        // Extract text from PDF and verify payment ID — skipped for image uploads
        let pdfText = '';
        const isImageReceipt = pdfFile.mimetype && pdfFile.mimetype.startsWith('image/');

        if (isImageReceipt) {
            // Image receipt: we can't parse text, so skip automated verification
            // Faculty will manually verify the screenshot during review
            logger.info('Image receipt uploaded — skipping automated PDF text verification', { paymentId: normalizedPaymentId });
        } else {
            // PDF path: extract text and verify payment ID is present
            try {
                await new Promise(resolve => setTimeout(resolve, 100));

                let dataBuffer;
                let retries = 3;
                while (retries > 0) {
                    try {
                        dataBuffer = fs.readFileSync(pdfFile.path);
                        break;
                    } catch (readError) {
                        retries--;
                        if (retries === 0) throw readError;
                        await new Promise(resolve => setTimeout(resolve, 200));
                    }
                }

                const pdfData = await pdfParse(dataBuffer);
                pdfText = pdfData.text;
                logger.debug('PDF text extracted', { length: pdfText.length });

                if (pdfText.trim().length < 30) {
                    // PDF is mostly image-based (scanned / QR-only Razorpay receipt).
                    // We cannot extract text, so skip automated verification and
                    // let faculty review the uploaded screenshot manually.
                    logger.warn('PDF text too short — image-only PDF, skipping auto-verification', {
                        paymentId: normalizedPaymentId, textLength: pdfText.trim().length
                    });
                } else {
                    const escapedId = normalizedPaymentId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
                    const paymentIdRegex = new RegExp(escapedId, 'i');
                    if (!paymentIdRegex.test(pdfText)) {
                        // Clean up uploaded file before returning error
                        try { fs.unlinkSync(pdfFile.path); } catch (_) { }
                        return res.status(400).json({ error: 'Payment ID not found in the uploaded PDF. Please make sure you entered the correct Payment ID (starts with pay_) and uploaded the right receipt. Alternatively, upload a screenshot image of your receipt.' });
                    }
                }
            } catch (pdfError) {
                logger.error('PDF parsing error:', pdfError);
                // Clean up uploaded file
                try { fs.unlinkSync(pdfFile.path); } catch (_) { }
                return res.status(400).json({ error: 'Unable to read PDF. Please ensure you uploaded a valid PDF receipt, or upload a screenshot image instead.' });
            }
        }

        // All checks passed — Create user and auto-approve
        const password = generatePassword();

        const user = new User({
            name,
            email: email.toLowerCase(),
            phone,
            college,
            department,
            studentId: studentId || '',
            universityEmail: (universityEmail || '').toLowerCase(),
            yearOfStudy: yearOfStudy || '',
            gender: ['male', 'female', 'other'].includes(gender) ? gender : '',
            eventChoices: typeof eventChoices === 'string' ? JSON.parse(eventChoices) : (eventChoices || {}),
            selectedEvents: Array.isArray(selectedEvents) ? selectedEvents :
                (typeof selectedEvents === 'string' ? JSON.parse(selectedEvents) : []),
            verificationStatus: 'approved',
            paymentStatus: 'completed',
            paymentAmount: payment.amount / 100,
            role: 'participant',
            razorpayPaymentId: normalizedPaymentId,
            // Who actually paid, as recorded by Razorpay (for faculty to see)
            razorpayPayerEmail: payment.email || '',
            razorpayPayerContact: payment.contact || '',
            paidAt: payment.created_at ? new Date(payment.created_at * 1000) : undefined,
            paymentScreenshot: `/uploads/receipts/${pdfFile.filename}`,
            password: password,
            verifiedAt: new Date()
        });

        await user.save();

        // ── Auto-assign sequential registration ID (SS26-001, SS26-002, …) ──────
        // Retry loop: if two concurrent registrations pick the same number,
        // MongoDB’s unique sparse index throws code 11000 and we pick the next one.
        let idAssigned = false;
        for (let attempt = 1; attempt <= 5 && !idAssigned; attempt++) {
            try {
                if (attempt > 1) await new Promise(r => setTimeout(r, 60 * attempt));
                const lastUser = await User.findOne(
                    { role: 'participant', registrationId: { $exists: true, $ne: null } },
                    { registrationId: 1 },
                    { sort: { registrationId: -1 } }
                );
                let nextNum = 1;
                if (lastUser?.registrationId) {
                    const match = lastUser.registrationId.match(/SS26-(\d+)/);
                    if (match) nextNum = parseInt(match[1], 10) + 1;
                }
                user.registrationId = `SS26-${String(nextNum).padStart(3, '0')}`;
                await user.save();
                idAssigned = true;
                logger.info('Registration ID assigned', { registrationId: user.registrationId, userId: user._id, attempt });
            } catch (idError) {
                if (idError.code === 11000) {
                    // Another concurrent request grabbed this number — retry with higher
                    logger.warn('registrationId collision on attempt ' + attempt, { userId: user._id });
                    continue;
                }
                logger.error('Failed to assign registrationId', { error: idError.message, userId: user._id });
                break; // non-duplicate error — give up
            }
        }
        if (!idAssigned) {
            logger.error('Could not assign registrationId after 5 attempts — backfill needed', { userId: user._id });
        }

        // Send email — with retry (3 attempts, exponential back-off)
        // Awaited so we can mark success/failure on the user record
        let emailSent = false;
        try {
            emailSent = await sendCredentialsEmail(user, password);
        } catch (emailError) {
            // sendCredentialsEmail already retries internally; this catch is a final safety net
            logger.error('Credentials email failed after all retries', { error: emailError.message, userId: user._id });
        }

        // Persist email delivery status so faculty dashboard can surface failures
        try {
            user.credentialsEmailSent = emailSent;
            if (!emailSent) user.credentialsEmailFailedAt = new Date();
            await user.save();
        } catch (saveErr) {
            logger.error('Failed to persist email status on user', { error: saveErr.message, userId: user._id });
        }

        logger.info('User registered and auto-approved', {
            userId: user._id,
            email: user.email,
            registrationId: user.registrationId,
            credentialsEmailSent: emailSent
        });

        res.status(201).json({
            message: 'Registration successful! Check your email for login credentials.',
            // Return plaintext password so the success screen can show it
            // (only shown once on screen — never stored in plaintext in DB)
            password: password,
            registrationId: user.registrationId,
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                phone: user.phone,
                verificationStatus: user.verificationStatus,
                registrationId: user.registrationId
            }
        });
    } catch (error) {
        // Fix #6 — Clean up any uploaded file so disk stays clean on failure
        if (req.file && req.file.path) {
            try { fs.unlinkSync(req.file.path); } catch (_) { }
        }
        // Two submissions with the same payment (or email) at the same moment:
        // the database's unique indexes let only the first one through
        if (error.code === 11000) {
            const field = Object.keys(error.keyPattern || {})[0];
            logger.warn('Registration rejected: duplicate ' + field);
            return res.status(400).json(field === 'razorpayPaymentId'
                ? { error: PAYMENT_MESSAGES.ALREADY_USED, code: 'ALREADY_USED' }
                : { error: 'Email already registered.' });
        }
        logger.error('Registration error:', error);
        res.status(500).json({ error: 'Registration failed. Please try again.' });
    }
});

// ==========================================
// ADMIN VERIFICATION ROUTES (kept for backward compat)
// ==========================================
app.get('/api/admin/pending', authenticate, authorize('faculty'), async (req, res) => {
    try {
        const pending = await User.find({ verificationStatus: 'pending' })
            .sort({ createdAt: -1 });
        res.json(pending);
    } catch (error) {
        logger.error('Error fetching pending:', error);
        res.status(500).json({ error: 'Server error' });
    }
});

app.post('/api/admin/verify/:id', authenticate, authorize('faculty'), async (req, res) => {
    try {
        const { id } = req.params;
        const user = await User.findById(id);
        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }

        if (user.verificationStatus !== 'pending') {
            return res.status(400).json({ error: 'User already processed' });
        }

        const password = generatePassword();
        user.password = password;
        user.verificationStatus = 'approved';
        user.paymentStatus = 'completed';
        user.verifiedAt = new Date();

        await user.save();

        // Send email asynchronously (don't block response)
        sendCredentialsEmail(user, password)
            .then((emailSent) => {
                logger.info('Credentials email sent', { success: emailSent, userId: user._id });
            })
            .catch((emailError) => {
                logger.error('Email sending failed (async)', { error: emailError, userId: user._id });
            });

        logger.info('User verified by admin', { userId: user._id, email: user.email });
        res.json({
            message: 'User verified successfully. Credentials have been emailed to the participant.',
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                verificationStatus: user.verificationStatus,
                registrationId: user.registrationId || null
            }
        });
    } catch (error) {
        logger.error('Verification error:', error);
        res.status(500).json({ error: 'Verification failed: ' + error.message });
    }
});

app.post('/api/admin/reject/:id', authenticate, authorize('faculty'), async (req, res) => {
    try {
        const { id } = req.params;
        const { reason } = req.body;
        const { sendRejectionEmail } = require('./services/emailService');

        const user = await User.findById(id);
        if (!user) {
            return res.status(404).json({ error: 'User not found' });
        }

        if (user.verificationStatus !== 'pending') {
            return res.status(400).json({ error: 'User already processed' });
        }

        user.verificationStatus = 'rejected';
        user.rejectionReason = reason || 'Payment verification failed';
        user.verifiedAt = new Date();

        await user.save();

        await sendRejectionEmail(user, reason);

        logger.info('User rejected by admin', { userId: user._id, email: user.email, reason });
        res.json({ message: 'User rejected', user });
    } catch (error) {
        logger.error('Rejection error:', error);
        res.status(500).json({ error: 'Rejection failed: ' + error.message });
    }
});

// ==========================================
// BACKFILL: Assign SS26-XXX IDs to existing participants
// ==========================================
app.post('/api/admin/backfill-registration-ids', authenticate, authorize('faculty'), async (req, res) => {
    try {
        // Get all participants without a registrationId, ordered by creation date
        const unassigned = await User.find(
            { role: 'participant', registrationId: { $exists: false } },
            null,
            { sort: { createdAt: 1 } }
        );

        if (unassigned.length === 0) {
            return res.json({ message: 'All participants already have registration IDs.', assigned: 0 });
        }

        // Find the current highest assigned sequence number
        const lastAssigned = await User.findOne(
            { role: 'participant', registrationId: { $exists: true, $ne: null } },
            { registrationId: 1 },
            { sort: { registrationId: -1 } }
        );

        let nextNum = 1;
        if (lastAssigned?.registrationId) {
            const match = lastAssigned.registrationId.match(/SS26-(\d+)/);
            if (match) nextNum = parseInt(match[1], 10) + 1;
        }

        const updates = [];
        for (const user of unassigned) {
            user.registrationId = `SS26-${String(nextNum).padStart(3, '0')}`;
            updates.push(user.save());
            nextNum++;
        }
        await Promise.all(updates);

        res.json({
            message: `Assigned registration IDs to ${unassigned.length} participants.`,
            assigned: unassigned.length,
            range: `SS26-${String(nextNum - unassigned.length).padStart(3, '0')} → SS26-${String(nextNum - 1).padStart(3, '0')}`
        });
    } catch (error) {
        logger.error('Backfill error:', error);
        res.status(500).json({ error: 'Backfill failed.' });
    }
});

// ==========================================
// MANUAL ADD PARTICIPANT (Faculty only)
// For participants who paid but couldn't register due to registration being closed
// ==========================================
app.post('/api/admin/add-participant', authenticate, authorize('faculty'), async (req, res) => {
    try {
        const {
            name, email, phone, college, department,
            studentId, universityEmail, yearOfStudy,
            razorpayPaymentId, paymentAmount,
            eventChoices   // { day1Workshop, panelDiscussion, expertInsights, aiInVlsi, sharkTank, treasureHunt, silentGallery }
        } = req.body;

        // ── Basic validation ───────────────────────────────────────────────
        if (!name || !email || !phone) {
            return res.status(400).json({ error: 'Name, email, and phone are required.' });
        }
        const emailRegex = /^\S+@\S+\.\S+$/;
        if (!emailRegex.test(email)) {
            return res.status(400).json({ error: 'Please provide a valid email address.' });
        }

        // ── Duplicate guards ───────────────────────────────────────────────
        const existingEmail = await User.findOne({ email: email.toLowerCase() });
        if (existingEmail) {
            return res.status(400).json({ error: `Email ${email} is already registered.` });
        }
        if (razorpayPaymentId) {
            const normalizedPaymentId = razorpayPaymentId.trim();
            if (!/^pay_[A-Za-z0-9]+$/.test(normalizedPaymentId)) {
                return res.status(400).json({ error: 'Invalid Payment ID format. Must start with "pay_".' });
            }
            const existingPayment = await User.findOne({ razorpayPaymentId: normalizedPaymentId });
            if (existingPayment) {
                return res.status(400).json({ error: 'This Payment ID is already linked to another account.' });
            }
        }

        // ── Create user — auto-approved ────────────────────────────────────
        const password = generatePassword();
        const user = new User({
            name,
            email: email.toLowerCase(),
            phone,
            college: college || '',
            department: department || '',
            studentId: studentId || '',
            universityEmail: (universityEmail || '').toLowerCase(),
            yearOfStudy: yearOfStudy || '',
            eventChoices: eventChoices || {},
            verificationStatus: 'approved',
            paymentStatus: 'completed',
            paymentAmount: parseInt(paymentAmount) || parseInt(process.env.REGISTRATION_FEE) || 299,
            role: 'participant',
            razorpayPaymentId: razorpayPaymentId ? razorpayPaymentId.trim() : undefined,
            password: password,
            verifiedAt: new Date(),
            verifiedBy: req.user._id,
        });
        await user.save();

        // ── Auto-assign SS26-XXX registration ID (with collision retry) ────
        let idAssigned = false;
        for (let attempt = 1; attempt <= 5 && !idAssigned; attempt++) {
            try {
                if (attempt > 1) await new Promise(r => setTimeout(r, 60 * attempt));
                const lastUser = await User.findOne(
                    { role: 'participant', registrationId: { $exists: true, $ne: null } },
                    { registrationId: 1 },
                    { sort: { registrationId: -1 } }
                );
                let nextNum = 1;
                if (lastUser?.registrationId) {
                    const match = lastUser.registrationId.match(/SS26-(\d+)/);
                    if (match) nextNum = parseInt(match[1], 10) + 1;
                }
                user.registrationId = `SS26-${String(nextNum).padStart(3, '0')}`;
                await user.save();
                idAssigned = true;
                logger.info('Manual add — Registration ID assigned', { registrationId: user.registrationId, userId: user._id, addedBy: req.user.email });
            } catch (idError) {
                if (idError.code === 11000) continue; // collision — retry
                logger.error('Manual add — Failed to assign registrationId', { error: idError.message });
                break;
            }
        }

        // ── Send credentials email ─────────────────────────────────────────
        let emailSent = false;
        try {
            emailSent = await sendCredentialsEmail(user, password);
        } catch (emailError) {
            logger.error('Manual add — Credentials email failed', { error: emailError.message, userId: user._id });
        }
        user.credentialsEmailSent = emailSent;
        if (!emailSent) user.credentialsEmailFailedAt = new Date();
        await user.save();

        logger.info('Participant manually added by faculty', {
            userId: user._id, email: user.email, registrationId: user.registrationId,
            addedBy: req.user.email, credentialsEmailSent: emailSent
        });

        res.status(201).json({
            message: `Participant added successfully${emailSent ? ' and credentials emailed.' : '. ⚠️ Email failed — share password manually.'}`,
            password,          // Return plaintext so faculty can copy it if email fails
            registrationId: user.registrationId,
            emailSent,
            user: {
                id: user._id,
                name: user.name,
                email: user.email,
                phone: user.phone,
                registrationId: user.registrationId,
                verificationStatus: user.verificationStatus,
            }
        });
    } catch (error) {
        logger.error('Manual add-participant error:', error);
        res.status(500).json({ error: 'Failed to add participant: ' + error.message });
    }
});

// (seed-faculty and demo-seed endpoints removed — no longer needed in production)

// ==========================================
// HEALTH CHECK
// ==========================================
app.get('/', (req, res) => {
    res.send('API is running...');
});

app.get('/api/health', (req, res) => {
    res.json({
        status: 'ok',
        timestamp: new Date().toISOString(),
        database: 'MongoDB',
        cloudinary: !!(process.env.CLOUDINARY_CLOUD_NAME)
    });
});

// ==========================================
// GLOBAL ERROR HANDLER — must be last, after all routes
// Catches multer errors (file-too-large, wrong type) and any other
// unhandled errors and returns clean JSON instead of HTML.
// ==========================================
app.use((err, req, res, next) => { // eslint-disable-line no-unused-vars
    // Clean up any partially uploaded file so disk stays clean
    if (req.file?.path) {
        try { fs.unlinkSync(req.file.path); } catch (_) {}
    }

    // Multer: file exceeds size limit
    if (err.code === 'LIMIT_FILE_SIZE') {
        return res.status(400).json({ error: 'File is too large. Maximum allowed size is 10 MB.' });
    }

    // Multer: fileFilter rejected the type
    if (err.message && (err.message.includes('Only PDF') || err.message.includes('image screenshots'))) {
        return res.status(400).json({ error: 'Invalid file type. Please upload a PDF receipt or an image screenshot (JPG/PNG).' });
    }

    // CORS rejection
    if (err.message === 'Not allowed by CORS') {
        return res.status(403).json({ error: 'CORS: origin not allowed.' });
    }

    logger.error('Unhandled server error:', { message: err.message, code: err.code, stack: err.stack });
    res.status(err.status || err.statusCode || 500).json({
        error: err.message || 'Something went wrong on our end. Please try again.'
    });
});

// Start server
// HOST is unset on the live server (listens normally); the local test environment
// sets 127.0.0.1 so it is reachable from this computer only
app.listen(PORT, process.env.HOST, () => {
    logger.info(`Server running on http://localhost:${PORT}`);
    logger.info(`Uploads directory: ${uploadsDir}`);
    logger.info('Database: MongoDB');
    logger.info(`Cloudinary: ${process.env.CLOUDINARY_CLOUD_NAME ? 'Configured' : 'Not configured'}`);
    // Verify SMTP on startup so email failures show in logs immediately
    verifyEmailTransporter();
});
