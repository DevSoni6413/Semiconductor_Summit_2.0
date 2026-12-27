import React, { useState, useRef } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import {
    Upload, CheckCircle, AlertCircle, ArrowLeft, ArrowRight,
    CreditCard, User, Mail, Phone, Building,
    ExternalLink, FileText, Info, Calendar, Zap, Target, Image,
    Copy, Check as CheckIcon
} from 'lucide-react';
import api from '../services/api';
import { editionColor, useEdition } from '../lib/edition';
import SlideCommit from '../components/reactbits/SlideCommit';
import ParticleField from '../components/ParticleField';
import FacultySignup, { SignupChoice } from '../components/FacultySignup';
import './Register.css';

// Registration stays closed on the live site. Only the local test environment
// (npm run test-env, see TESTING.md) sets these, to try the full flow safely.
const REGISTRATION_OPEN = import.meta.env.VITE_REGISTRATION_OPEN === 'true';
const TEST_MODE = import.meta.env.VITE_TEST_MODE === 'true';
// 2.0 is over: its form opens only in the test environment. 3.0 opens with REGISTRATION_OPEN.
const isRegistrationOpen = (edition) => REGISTRATION_OPEN && (edition.is3 || TEST_MODE);

const REGISTRATION_FEE = 299;
// The test environment points this at a fake Razorpay (no real money); live uses the real page
const PAYMENT_LINK = import.meta.env.VITE_PAYMENT_LINK || 'https://rzp.io/rzp/NsZUsMqO';

// Slide-to-pay opens the Razorpay page in a new tab (the slide is the user gesture)
const openPaymentPage = () => {
    const tab = window.open(PAYMENT_LINK, '_blank');
    if (tab) tab.opener = null;
};

const STEPS = [
    { id: 1, label: 'Your Details' },
    { id: 2, label: 'Day 1 Events' },
    { id: 3, label: 'Day 2 Events' },
    { id: 4, label: 'Day 3 Events' },
    { id: 5, label: 'Payment' },
];

const INITIAL_FORM = {
    name: '', studentId: '', email: '', universityEmail: '',
    phone: '', isCharusat: '', university: '', department: '', yearOfStudy: '', gender: '',
    day1Workshop: '',
    // Optional Yes/No talks start unanswered (null) so neither option is preselected
    panelDiscussion: null,         // Day 1 — Inaugural Talk & Panel Discussion
    expertInsights: null,          // Day 2 — Expert Insights: VLSI vs Embedded
    aiInVlsi: null,                // Day 3 — AI-Powered VLSI Talk
    sharkTank: '', sharkTankRulesAccepted: false,
    treasureHunt: '', silentGallery: '',
    paymentId: '', pdfFile: null,
};

const Register = () => {
    const edition = useEdition();
    const [params] = useSearchParams();
    if (isRegistrationOpen(edition)) {
        // 3.0 first asks who is joining. Any other link (e.g. coming back from paying) is a participant's
        if (edition.is3 && params.get('as') === 'faculty') return <FacultySignup />;
        if (edition.is3 && params.size === 0) return <SignupChoice />;
        return <RegisterForm />;
    }

    // ── REGISTRATION CLOSED ──────────────────────────────────
    return (
        <div className="register-page" style={{ position: 'relative', overflow: 'hidden' }}>
            <div className="hero-bg"><div className="hero-grid" /><div className="hero-glow hero-glow-1" /><div className="hero-glow hero-glow-2" /><ParticleField count={40} /></div>
            <div className="register-container success-container" style={{ position: 'relative', zIndex: 1, textAlign: 'center' }}>
                <div className="success-icon" style={{ color: '#f97316' }}>
                    <AlertCircle size={80} />
                </div>
                <h1 style={{ color: '#f97316' }}>{edition.is3 ? 'Registration Opens Soon' : 'Registration Closed'}</h1>
                <p className="success-message">
                    {edition.is3
                        ? <>Registration for <strong>{edition.name}</strong> ({edition.datesLong}) opens soon.<br />Already registered? <Link to={edition.to('/login')} style={{ color: '#22c55e' }}>Sign in to your dashboard</Link>.</>
                        : <>Registration for <strong>{edition.name}</strong> is now closed.<br />If you have already registered, please <Link to={edition.to('/login')} style={{ color: '#22c55e' }}>login to your dashboard</Link>.</>}
                </p>
                <p style={{ fontSize: '0.9rem', color: 'rgba(148,163,184,0.7)', marginTop: '0.5rem' }}>
                    For queries, contact us at the <Link to={edition.to('/contact')} style={{ color: '#22c55e' }}>Contact page</Link>.
                </p>
                <div style={{ marginTop: '2rem', display: 'flex', gap: '12px', justifyContent: 'center', flexWrap: 'wrap' }}>
                    <Link to={edition.to('/login')} className="btn btn-primary">Go to Login</Link>
                    <Link to={edition.to('/')} className="btn btn-secondary"><ArrowLeft size={20} />Back to Home</Link>
                </div>
            </div>
        </div>
    );
};

const WORKSHOPS = { 'rtl-gds': 'RTL & Self-Checking Testbench', fpga: 'FPGA Interfacing', none: 'Not attending' };

/** Payment step: a review of everything chosen, grouped by day, each part editable. */
const RegistrationSummary = ({ formData, collegeName, isTreasureHuntEligible, onEdit }) => {
    const attend = (v) => (v ? ['yes', 'Attending'] : ['no', 'Not attending']);
    const joins = (v) => (v === 'yes' ? ['yes', 'Participant'] : ['no', 'Not participating']);
    const days = [
        {
            step: 2, label: 'Day 1', items: [
                ['Panel Discussion', ...attend(formData.panelDiscussion)],
                ['Workshop', formData.day1Workshop && formData.day1Workshop !== 'none' ? 'yes' : 'no', WORKSHOPS[formData.day1Workshop] || 'Not attending'],
            ],
        },
        {
            step: 3, label: 'Day 2', items: [
                ['Expert Insights', ...attend(formData.expertInsights)],
                ['Silicon Shark Tank', formData.sharkTank === 'yes' ? 'yes' : 'info', formData.sharkTank === 'yes' ? 'Participant' : 'Visitor'],
            ],
        },
        {
            step: 4, label: 'Day 3', items: [
                ['AI-Powered VLSI', ...attend(formData.aiInVlsi)],
                ['Treasure Hunt', ...(isTreasureHuntEligible ? joins(formData.treasureHunt) : ['no', 'Not eligible (4th year)'])],
                ['Silent Gallery', ...joins(formData.silentGallery)],
            ],
        },
    ];
    const initials = formData.name.trim().split(/\s+/).slice(0, 2).map(w => w[0]?.toUpperCase()).join('');

    return (
        <section className="reg-summary" aria-label="Registration summary">
            <div className="reg-summary-person">
                <div className="reg-summary-avatar" aria-hidden="true">{initials || '?'}</div>
                <div className="reg-summary-who">
                    <strong>{formData.name}</strong>
                    <span>{collegeName}{formData.yearOfStudy ? ` · ${formData.yearOfStudy}` : ''}</span>
                    <span>{formData.email}</span>
                </div>
                <button type="button" className="reg-summary-edit" onClick={() => onEdit(1)}>Edit</button>
            </div>

            <div className="reg-summary-days">
                {days.map(day => (
                    <div key={day.label} className="reg-summary-day">
                        <div className="reg-summary-day-head">
                            <span>{day.label}</span>
                            <button type="button" className="reg-summary-edit" onClick={() => onEdit(day.step)}>Edit</button>
                        </div>
                        <ul>
                            {day.items.map(([name, state, value]) => (
                                <li key={name} className={`is-${state}`}>
                                    <span className="reg-summary-dot" aria-hidden="true" />
                                    <span className="reg-summary-name">{name}</span>
                                    <span className="reg-summary-value">{value}</span>
                                </li>
                            ))}
                        </ul>
                    </div>
                ))}
            </div>
        </section>
    );
};

const RegisterForm = () => {
    const edition = useEdition();
    const [searchParams] = useSearchParams();
    const [step, setStep] = useState(1);
    const [formData, setFormData] = useState(() => {
        const ev = searchParams.get('event');
        if (!ev) return INITIAL_FORM;
        return {
            ...INITIAL_FORM,
            panelDiscussion: ev === 'panelDiscussion' ? true : null,
            expertInsights: ev === 'expertInsights' ? true : null,
            aiInVlsi: ev === 'aiInVlsi' ? true : null,
            day1Workshop: ['rtl-gds', 'fpga'].includes(ev) ? ev : '',
        };
    });
    const [fieldErrors, setFieldErrors] = useState({});
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(false);
    const [loadingMessage, setLoadingMessage] = useState('');
    const [success, setSuccess] = useState(false);
    const [generatedPassword, setGeneratedPassword] = useState('');
    const [copiedPwd, setCopiedPwd] = useState(false);
    // Fix #6 — Prevent double-tap / double-submission
    const isSubmitting = useRef(false);

    const handleChange = (e) => {
        const { name, value, type, checked } = e.target;
        setFormData(prev => ({ ...prev, [name]: type === 'checkbox' ? checked : value }));
        setError('');
        setFieldErrors(prev => {
            const next = { ...prev };
            if (name === 'email' || name === 'universityEmail') {
                if (value && !/^\S+@\S+\.\S+$/.test(value)) {
                    next[name] = 'Please enter a valid email address';
                } else {
                    delete next[name];
                }
            }
            if (name === 'phone') {
                if (value && !/^\d{10}$/.test(value)) {
                    next.phone = 'Enter a valid 10-digit mobile number';
                } else {
                    delete next.phone;
                }
            }
            return next;
        });
    };

    // Fix #4 — Accept PDF or image (iOS users often screenshot receipt instead of saving PDF)
    const handlePdfUpload = (e) => {
        const file = e.target.files[0];
        if (!file) return;
        const isPdf = file.type === 'application/pdf';
        const isImage = file.type.startsWith('image/');
        if (!isPdf && !isImage) {
            setError('Please upload your PDF receipt or an image (JPG/PNG) of the receipt');
            return;
        }
        if (file.size > 10 * 1024 * 1024) { setError('File size must be less than 10MB'); return; }
        setFormData(prev => ({ ...prev, pdfFile: file }));
        setError('');
    };

    const isTreasureHuntEligible = !['4th Year'].includes(formData.yearOfStudy);

    const validateStep = (s) => {
        if (s === 1) {
            if (!formData.isCharusat) return 'Please select your university / institute';
            if (formData.isCharusat === 'other' && !formData.university.trim()) return 'Please enter your college / university name';
            if (!formData.name.trim()) return 'Please enter your full name';
            if (!formData.studentId.trim()) return 'Please enter your Student ID number';
            if (!/^\S+@\S+\.\S+$/.test(formData.universityEmail)) return 'Please enter a valid university email address';
            if (!/^\S+@\S+\.\S+$/.test(formData.email)) return 'Please enter a valid personal email address';
            if (!/^\d{10}$/.test(formData.phone)) return 'Please enter a valid 10-digit phone number';
            if (!formData.department.trim()) return 'Please enter your department / branch';
            if (!formData.yearOfStudy) return 'Please select your year of study';
            if (!formData.gender) return 'Please select your gender (or Prefer not to say)';
        }
        if (s === 2) {
            if (!formData.day1Workshop) return 'Please select your Day 1 workshop preference';
        }
        if (s === 3) {
            if (!formData.sharkTank) return 'Please indicate if you are participating in Silicon Shark Tank';
            if (formData.sharkTank === 'yes' && !formData.sharkTankRulesAccepted) return 'You must accept the rules and regulations to participate in Silicon Shark Tank';
        }
        if (s === 4) {
            if (!formData.treasureHunt) return 'Please indicate if you are participating in the Treasure Hunt';
            if (!formData.silentGallery) return 'Please indicate if you are participating in the Silent Gallery';
        }
        if (s === 5) {
            if (!formData.paymentId.trim()) return 'Please enter the Payment ID from your receipt';
            if (!formData.paymentId.trim().startsWith('pay_')) return 'Payment ID must start with "pay_" (e.g., pay_KzJ9...)';
            if (!formData.pdfFile) return 'Please upload your payment receipt (PDF or image)';
        }
        return null;
    };

    const goNext = () => {
        const err = validateStep(step);
        if (err) { setError(err); return; }
        setError('');
        setStep(s => s + 1);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const goBack = () => { setError(''); setStep(s => s - 1); window.scrollTo({ top: 0, behavior: 'smooth' }); };

    const handleSubmit = async (e) => {
        e.preventDefault();
        // Fix #6 — block double-tap / re-submit while in flight
        if (isSubmitting.current) return;
        const err = validateStep(5);
        if (err) { setError(err); return; }

        isSubmitting.current = true;
        setLoading(true);
        setError('');
        setLoadingMessage('Uploading receipt...');

        // Keep track of timers so we can cancel them on completion
        const timers = [];

        try {
            const data = new FormData();
            data.append('name', formData.name.trim());
            data.append('email', formData.email.trim());
            data.append('universityEmail', formData.universityEmail.trim());
            data.append('phone', formData.phone.trim());
            data.append('studentId', formData.studentId.trim());
            data.append('college', formData.isCharusat === 'charusat' ? 'CHARUSAT' : formData.university.trim());
            data.append('department', formData.department.trim());
            data.append('yearOfStudy', formData.yearOfStudy);
            data.append('gender', formData.gender);
            data.append('paymentId', formData.paymentId.trim());
            data.append('paymentAmount', REGISTRATION_FEE);
            data.append('pdfReceipt', formData.pdfFile);
            data.append('eventChoices', JSON.stringify({
                day1Workshop: formData.day1Workshop,
                panelDiscussion: formData.panelDiscussion === true, // optional: unanswered = not attending
                expertInsights: formData.expertInsights === true, // optional: unanswered = not attending
                aiInVlsi: formData.aiInVlsi === true, // optional: unanswered = not attending
                sharkTank: formData.sharkTank === 'yes',
                treasureHunt: formData.treasureHunt === 'yes' && isTreasureHuntEligible,
                silentGallery: formData.silentGallery === 'yes',
            }));

            // Progressive loading messages — spaced out to match real server processing time
            timers.push(setTimeout(() => setLoadingMessage('Verifying payment receipt...'), 4000));
            timers.push(setTimeout(() => setLoadingMessage('Creating your account...'), 12000));
            timers.push(setTimeout(() => setLoadingMessage('Sending confirmation email...'), 22000));
            timers.push(setTimeout(() => setLoadingMessage('Almost done, please wait...'), 40000));
            timers.push(setTimeout(() => setLoadingMessage('Still processing — server is waking up, please stay on this page...'), 60000));

            const response = await api.post('/register', data, {
                headers: { 'Content-Type': 'multipart/form-data' },
                timeout: 120000, // 2 minutes — handles Render cold start (30–60 s) + processing
            });

            // Cancel any pending loading-message timers
            timers.forEach(t => clearTimeout(t));

            if (response.data.password) setGeneratedPassword(response.data.password);
            setLoadingMessage('Registration complete! 🎉');
            setTimeout(() => setSuccess(true), 600);
        } catch (err) {
            timers.forEach(t => clearTimeout(t));
            if (err.code === 'ECONNABORTED' || err.message?.includes('timeout')) {
                setError('The request is taking longer than expected. Please check your email — your registration may have been saved. If not, try again.');
            } else {
                // err.response?.data?.error  → JSON error from server
                // err.response?.data?.message → fallback for some server formats
                // err.message                 → network-level error (no response)
                const serverMsg = err.response?.data?.error || err.response?.data?.message;
                setError(serverMsg || 'Registration failed. Please check your receipt details and try again.');
            }
        } finally {
            setLoading(false);
            setLoadingMessage('');
            isSubmitting.current = false; // allow retry on error
        }
    };

    const collegeName = formData.isCharusat === 'charusat' ? 'CHARUSAT' : (formData.university || '—');

    // ── Success Screen ──────────────────────────────────────
    if (success) {
        return (
            <div className="register-page" style={{ position: 'relative', overflow: 'hidden' }}>
                <div className="hero-bg"><div className="hero-grid" /><div className="hero-glow hero-glow-1" /><div className="hero-glow hero-glow-2" /><ParticleField count={40} /></div>
                <div className="register-container success-container" style={{ position: 'relative', zIndex: 1 }}>
                    <div className="success-icon"><CheckCircle size={80} /></div>
                    <h1>Registration Successful! 🎉</h1>
                    <p className="success-message">Your account has been created! Use the credentials below to login. We've also sent a confirmation email (check spam if not in inbox).</p>
                    <div className="success-info">
                        <div className="info-item"><User size={20} /><span>Email: <strong>{formData.email}</strong></span></div>
                        <div className="info-item" style={{ background: 'rgba(34,197,94,0.1)', padding: '12px', borderRadius: '8px', border: '1px solid rgba(34,197,94,0.3)', gap: '10px' }}>
                            <Mail size={20} style={{ color: '#22c55e', flexShrink: 0 }} />
                            <span>Password: <code style={{ background: '#fff', color: '#0f172a', padding: '4px 8px', borderRadius: '4px', fontFamily: 'monospace', fontSize: '16px', fontWeight: 'bold' }}>{generatedPassword}</code></span>
                            <button
                                onClick={() => {
                                    navigator.clipboard.writeText(generatedPassword).then(() => {
                                        setCopiedPwd(true);
                                        setTimeout(() => setCopiedPwd(false), 2000);
                                    });
                                }}
                                title="Copy password"
                                style={{ background: 'none', border: '1px solid rgba(34,197,94,0.4)', borderRadius: '6px', cursor: 'var(--cursor-chip-hover)', padding: '4px 8px', color: copiedPwd ? '#22c55e' : 'rgba(148,163,184,0.8)', display: 'inline-flex', alignItems: 'center', gap: 4, flexShrink: 0 }}
                            >
                                {copiedPwd ? <CheckIcon size={15} /> : <Copy size={15} />}
                                {copiedPwd ? 'Copied' : 'Copy'}
                            </button>
                        </div>
                        <div className="info-item"><CreditCard size={20} /><span>Payment ID: <strong>{formData.paymentId}</strong></span></div>
                    </div>
                    <div style={{ background: 'rgba(251,191,36,0.1)', padding: '12px', borderRadius: '8px', border: '1px solid rgba(251,191,36,0.3)', marginTop: '20px', marginBottom: '20px' }}>
                        <p style={{ margin: 0, fontSize: '14px', color: '#fbbf24' }}>⚠️ <strong>Important:</strong> Save your password now. You can also use "Forgot Password" on the login page if needed.</p>
                    </div>
                    <Link to={edition.to('/login')} className="btn btn-primary">Go to Login</Link>
                    <Link to={edition.to('/')} className="btn btn-secondary" style={{ marginLeft: '12px' }}><ArrowLeft size={20} />Back to Home</Link>
                </div>
            </div>
        );
    }

    // ── Main Register Page ────────────────────────────────────
    return (
        <div className="register-page" style={{ position: 'relative', overflow: 'hidden' }}>
            <div className="hero-bg">
                <div className="hero-grid" />
                <div className="hero-glow hero-glow-1" />
                <div className="hero-glow hero-glow-2" />
                <ParticleField count={40} />
            </div>
            <div className="register-container" style={{ position: 'relative', zIndex: 1 }}>
                <Link to={edition.to('/')} className="back-link"><ArrowLeft size={20} />Back to Home</Link>

                <div className="register-header">
                    <h1>Register for <span className="text-gradient">{edition.name}</span></h1>
                    <p>CHARUSAT Campus · {edition.datesLong}</p>
                    <p className="register-signin">
                        Already have an account? <Link to={edition.to('/login')}>Sign in</Link>
                    </p>
                </div>

                {/* Progress Steps */}
                <div className="progress-steps">
                    {STEPS.map((s, idx) => (
                        <React.Fragment key={s.id}>
                            <div className={`step ${step === s.id ? 'active' : ''} ${step > s.id ? 'completed' : ''}`}>
                                <div className="step-number">{step > s.id ? '✓' : s.id}</div>
                                <span>{s.label}</span>
                            </div>
                            {idx < STEPS.length - 1 && <div className="step-line" />}
                        </React.Fragment>
                    ))}
                </div>

                {error && (
                    <div className="error-message">
                        <AlertCircle size={20} />
                        <span>
                            {error}
                            {/already registered/i.test(error) && (
                                <> <Link to={edition.to('/login')} className="error-link">Sign in instead</Link></>
                            )}
                        </span>
                    </div>
                )}

                {loading && (
                    <div className="loading-overlay">
                        <div className="loading-card">
                            <div className="loading-spinner" />
                            <h3>{loadingMessage}</h3>
                            <p>Please wait — this can take up to 60 seconds.</p>
                            <small>⚠️ Do not close this page or press back</small>
                        </div>
                    </div>
                )}

                {/* ═══ STEP 1 — Personal Details ═══ */}
                {step === 1 && (
                    <div className="form-step">
                        <div className="step-heading">
                            <User size={22} />
                            <div>
                                <h2>Personal Details</h2>
                                <p className="step-description">Fill in your information carefully. This will be used for certificates and communication.</p>
                            </div>
                        </div>

                        <div className="form-grid">
                            <div className="input-group full-width">
                                <label>University / Institute <span className="required">*</span></label>
                                <select name="isCharusat" value={formData.isCharusat} onChange={handleChange} className="input">
                                    <option value="">Select your university</option>
                                    <option value="charusat">CHARUSAT (Charotar University of Science and Technology)</option>
                                    <option value="other">Other</option>
                                </select>
                            </div>

                            {formData.isCharusat === 'other' && (
                                <div className="input-group full-width">
                                    <label>College / University Name <span className="required">*</span></label>
                                    <input type="text" name="university" value={formData.university} onChange={handleChange} placeholder="Enter your institution name" className="input" />
                                </div>
                            )}

                            <div className="input-group">
                                <label>Full Name <span className="required">*</span></label>
                                <input type="text" name="name" value={formData.name} onChange={handleChange} placeholder="As per college ID card" className="input" autoComplete="name" />
                            </div>

                            <div className="input-group">
                                <label>Student ID Number <span className="required">*</span></label>
                                <input type="text" name="studentId" value={formData.studentId} onChange={handleChange} placeholder={formData.isCharusat === 'charusat' ? 'e.g., 22EC048' : 'Your enrollment / roll number'} className="input" />
                            </div>

                            <div className="input-group">
                                <label>University Email Address <span className="required">*</span></label>
                                <input type="email" name="universityEmail" value={formData.universityEmail} onChange={handleChange} placeholder={formData.isCharusat === 'charusat' ? 'e.g., 22ec048@charusat.ac.in' : 'your@university.edu'} className={`input${fieldErrors.universityEmail ? ' input-error' : ''}`} />
                                {fieldErrors.universityEmail && <small className="field-error">{fieldErrors.universityEmail}</small>}
                            </div>

                            <div className="input-group">
                                <label>Personal Email Address <span className="required">*</span></label>
                                <input type="email" name="email" value={formData.email} onChange={handleChange} placeholder="your@gmail.com" className={`input${fieldErrors.email ? ' input-error' : ''}`} autoComplete="email" />
                                {fieldErrors.email
                                    ? <small className="field-error">{fieldErrors.email}</small>
                                    : <small className="input-hint">This will be your login email for the portal</small>
                                }
                            </div>

                            <div className="input-group">
                                <label>Phone Number <span className="required">*</span></label>
                                <input type="tel" name="phone" value={formData.phone} onChange={handleChange} placeholder="10-digit mobile number" className={`input${fieldErrors.phone ? ' input-error' : ''}`} autoComplete="tel" />
                                {fieldErrors.phone && <small className="field-error">{fieldErrors.phone}</small>}
                            </div>

                            <div className="input-group">
                                <label>Department / Branch <span className="required">*</span></label>
                                <input type="text" name="department" value={formData.department} onChange={handleChange} placeholder="e.g., Electronics & Communication" className="input" />
                            </div>

                            <div className="input-group full-width">
                                <label>Year of Study <span className="required">*</span></label>
                                <div className="option-cards-row">
                                    {['1st Year', '2nd Year', '3rd Year', '4th Year'].map(yr => (
                                        <label key={yr} className={`option-card ${formData.yearOfStudy === yr ? 'selected' : ''}`}>
                                            <input type="radio" name="yearOfStudy" value={yr} checked={formData.yearOfStudy === yr} onChange={handleChange} className="sr-only" />
                                            <span>{yr}</span>
                                        </label>
                                    ))}
                                </div>
                            </div>

                            <div className="input-group full-width">
                                <label>Gender <span className="required">*</span></label>
                                <div className="option-cards-row">
                                    {[{ val: 'male', label: 'Male' }, { val: 'female', label: 'Female' }, { val: 'other', label: 'Prefer not to say' }].map(g => (
                                        <label key={g.val} className={`option-card ${formData.gender === g.val ? 'selected' : ''}`}>
                                            <input type="radio" name="gender" value={g.val} checked={formData.gender === g.val} onChange={handleChange} className="sr-only" />
                                            <span>{g.label}</span>
                                        </label>
                                    ))}
                                </div>
                                <span className="input-hint">Only used to pick your dashboard avatar. You can change the avatar any time.</span>
                            </div>
                        </div>

                        <div className="form-actions">
                            <button type="button" className="btn btn-primary btn-proceed" onClick={goNext}>
                                Next: Day 1 Events <ArrowRight size={18} />
                            </button>
                        </div>
                    </div>
                )}

                {/* ═══ STEP 2 — Day 1 Events ═══ */}
                {step === 2 && (
                    <div className="form-step">
                        <div className="step-heading">
                            <Calendar size={22} />
                            <div><h2>Day 1 Events</h2><p className="step-description">Tuesday, 17 March 2026</p></div>
                        </div>

                        <div className="schedule-summary">
                            <div className="schedule-row fixed">
                                <span className="schedule-time">09:00 – 10:00 AM</span>
                                <span className="schedule-event">Registration &amp; Refreshment</span>
                                <span className="schedule-tag all">All</span>
                            </div>
                            <div className="schedule-row highlight">
                                <span className="schedule-time">10:00 – 11:30 AM</span>
                                <span className="schedule-event">Inaugural Talk &amp; Panel Discussion</span>
                                <span className="schedule-tag choose">Register Below</span>
                            </div>
                            <div className="schedule-row highlight">
                                <span className="schedule-time">01:30 – 04:30 PM</span>
                                <span className="schedule-event">Parallel Workshops (Choose One Below)</span>
                                <span className="schedule-tag choose">Choose 1</span>
                            </div>
                        </div>

                        {/* Panel Discussion opt-in */}
                        <div className="event-info-card" style={{ borderColor: 'rgba(167,139,250,0.35)', background: 'rgba(167,139,250,0.05)', marginBottom: '1.5rem' }}>
                            <div className="event-info-header">
                                <Info size={20} style={{ color: '#a78bfa' }} />
                                <h3 style={{ color: '#f1f5f9' }}>Inaugural Talk &amp; Panel Discussion</h3>
                                <span className="schedule-tag all" style={{ fontSize: '0.72rem' }}>10:00 – 11:30 AM</span>
                            </div>
                            <div className="event-info-body">
                                <p>A flagship session featuring eminent industry leaders and academicians discussing the future of semiconductors, VLSI, and embedded systems in India.</p>
                            </div>
                        </div>

                        <div className="section-label">
                            <Info size={16} /> Will you attend the Inaugural Talk &amp; Panel Discussion? <span style={{ fontSize: '0.8em', color: 'rgba(148,163,184,0.8)', marginLeft: '6px' }}>(Optional)</span>
                        </div>
                        <div className="option-cards-row" style={{ marginBottom: '1.75rem' }}>
                            {[{ val: true, label: '✅  Yes, I will attend' }, { val: false, label: 'No / Undecided' }].map(opt => (
                                <label key={String(opt.val)} className={`option-card wide ${formData.panelDiscussion === opt.val ? 'selected' : ''}`}>
                                    <input type="radio" name="panelDiscussion" value={String(opt.val)}
                                        checked={formData.panelDiscussion === opt.val}
                                        onChange={() => setFormData(prev => ({ ...prev, panelDiscussion: opt.val }))}
                                        className="sr-only" />
                                    <span>{opt.label}</span>
                                </label>
                            ))}
                        </div>

                        <div className="section-label">
                            <Zap size={16} /> Which workshop will you attend on Day 1 (1:30 – 4:30 PM)? <span className="required">*</span>
                        </div>

                        <div className="info-note">
                            <Info size={16} />
                            <span>These two workshops run simultaneously. You can only attend <strong>one</strong>.<br />
                                🎯 RTL &amp; Testbench – recommended for 3rd &amp; 4th year &nbsp;|&nbsp; FPGA Workshop – recommended for 1st &amp; 2nd year</span>
                        </div>

                        <div className="option-cards-col">
                            {[
                                { val: 'rtl-gds', title: 'Writing Industry-Ready RTL & Self-Checking Testbench', sub: 'Recommended for 3rd & 4th year students', soft: !['3rd Year', '4th Year'].includes(formData.yearOfStudy) },
                                { val: 'fpga', title: 'From Logic to Hardware: FPGA Interfacing Workshop', sub: 'Recommended for 1st & 2nd year students', soft: ['3rd Year', '4th Year'].includes(formData.yearOfStudy) },
                                { val: 'none', title: 'I will not attend any workshop on Day 1', sub: 'You will still attend the morning sessions', soft: false },
                            ].map(opt => (
                                <label key={opt.val} className={`option-card-lg ${formData.day1Workshop === opt.val ? 'selected' : ''} ${opt.soft ? 'soft-disabled' : ''}`}>
                                    <input type="radio" name="day1Workshop" value={opt.val} checked={formData.day1Workshop === opt.val} onChange={handleChange} className="sr-only" />
                                    <div className="option-card-lg-body">
                                        <div className="option-card-lg-title">{opt.title}</div>
                                        <div className="option-card-lg-sub">{opt.sub}</div>
                                    </div>
                                    <div className="option-radio-dot" />
                                </label>
                            ))}
                        </div>

                        <div className="form-actions">
                            <button type="button" className="btn btn-secondary" onClick={goBack}><ArrowLeft size={18} />Back</button>
                            <button type="button" className="btn btn-primary" onClick={goNext}>Next: Day 2 Events <ArrowRight size={18} /></button>
                        </div>
                    </div>
                )}

                {/* ═══ STEP 3 — Day 2 Events ═══ */}
                {step === 3 && (
                    <div className="form-step">
                        <div className="step-heading">
                            <Target size={22} />
                            <div><h2>Day 2 Events</h2><p className="step-description">Wednesday, 18 March 2026</p></div>
                        </div>

                        <div className="schedule-summary">
                            <div className="schedule-row highlight">
                                <span className="schedule-time">09:30 – 11:30 AM</span>
                                <span className="schedule-event">Expert Insights: VLSI vs Embedded</span>
                                <span className="schedule-tag choose">Register Below</span>
                            </div>
                            <div className="schedule-row fixed">
                                <span className="schedule-time">Whole Day</span>
                                <span className="schedule-event">Technical Events &amp; Activities</span>
                                <span className="schedule-tag all">All</span>
                            </div>
                            <div className="schedule-row highlight">
                                <span className="schedule-time">12:30 – 04:30 PM</span>
                                <span className="schedule-event">Silicon Shark Tank – Innovation Pitch</span>
                                <span className="schedule-tag choose">Register Below</span>
                            </div>
                        </div>

                        {/* Expert Insights opt-in */}
                        <div className="event-info-card" style={{ borderColor: 'rgba(167,139,250,0.35)', background: 'rgba(167,139,250,0.05)', marginBottom: '1.5rem' }}>
                            <div className="event-info-header">
                                <Info size={20} style={{ color: '#a78bfa' }} />
                                <h3 style={{ color: '#f1f5f9' }}>Expert Insights: VLSI vs Embedded</h3>
                                <span className="schedule-tag all" style={{ fontSize: '0.72rem' }}>09:30 – 11:30 AM</span>
                            </div>
                            <div className="event-info-body">
                                <p>A comprehensive expert talk comparing VLSI and Embedded Systems career paths, industry trends, skill requirements, and opportunities in the current semiconductor landscape.</p>
                            </div>
                        </div>

                        <div className="section-label">
                            <Info size={16} /> Will you attend Expert Insights: VLSI vs Embedded? <span style={{ fontSize: '0.8em', color: 'rgba(148,163,184,0.8)', marginLeft: '6px' }}>(Optional)</span>
                        </div>
                        <div className="option-cards-row" style={{ marginBottom: '1.75rem' }}>
                            {[{ val: true, label: '✅  Yes, I will attend' }, { val: false, label: 'No / Undecided' }].map(opt => (
                                <label key={String(opt.val)} className={`option-card wide ${formData.expertInsights === opt.val ? 'selected' : ''}`}>
                                    <input type="radio" name="expertInsights" value={String(opt.val)}
                                        checked={formData.expertInsights === opt.val}
                                        onChange={() => setFormData(prev => ({ ...prev, expertInsights: opt.val }))}
                                        className="sr-only" />
                                    <span>{opt.label}</span>
                                </label>
                            ))}
                        </div>

                        <div className="event-info-card" style={{ borderColor: 'rgba(99,179,237,0.35)', background: 'rgba(99,179,237,0.05)' }}>
                            <div className="event-info-header">
                                <Zap size={20} style={{ color: '#60a5fa' }} />
                                <h3 style={{ color: '#f1f5f9' }}>Whole Day Technical Events</h3>
                                <span className="schedule-tag all" style={{ fontSize: '0.72rem' }}>Open to All</span>
                            </div>
                            <div className="event-info-body">
                                <p>Throughout Day 2, the following technical activities run in parallel — drop in any time during the day. No separate registration required.</p>
                                <div className="event-rounds">
                                    <div className="event-round" style={{ borderLeftColor: '#60a5fa' }}><strong>Spin the Wheel — Let the Logic Choose Your Challenge.</strong><span>Spin the wheel and tackle a randomly assigned technical challenge — every spin is a different test of your skills.</span></div>
                                    <div className="event-round" style={{ borderLeftColor: '#60a5fa' }}><strong>Circuit Puzzle — Design It Right or Watch It Fail.</strong><span>Piece together a working circuit from given components — one wrong connection and it all falls apart.</span></div>
                                    <div className="event-round" style={{ borderLeftColor: '#60a5fa' }}><strong>Cross the Words. Connect the Concepts.</strong><span>A technical crossword challenge — fill in the grid using clues from electronics, VLSI, and semiconductor theory.</span></div>
                                </div>
                                <div className="info-note small"><Info size={14} /><span>All of the above are included in your registration. Just show up!</span></div>
                            </div>
                        </div>

                        <div className="event-info-card shark">
                            <div className="event-info-header">
                                <Target size={20} />
                                <h3>Silicon Shark Tank</h3>
                                <span className="badge-prize">🏆 FREE Internship for Winning Team!</span>
                            </div>
                            <div className="event-info-body">
                                <p>Submit your original idea in semiconductor, VLSI, or FPGA. ⚠️ AI-generated or plagiarized content is strictly prohibited.</p>
                                <div className="event-rounds">
                                    <div className="event-round"><strong>Round 1 – Idea Submission</strong><span>Document ≤200 words: Problem, Solution, Innovation, Technical Domain. Shortlisted teams notified by email.</span></div>
                                    <div className="event-round"><strong>Round 2 – Live Pitch to the Sharks</strong><span>7 min presentation + 3 min Q&amp;A · Team: max 2 members · Prototype not mandatory</span></div>
                                </div>
                            </div>
                        </div>

                        <div className="section-label">Are you participating in Silicon Shark Tank? <span className="required">*</span></div>
                        <div className="option-cards-row">
                            {[{ val: 'yes', label: 'Yes, I want to participate' }, { val: 'no', label: 'No, I will attend as a visitor' }].map(opt => (
                                <label key={opt.val} className={`option-card wide ${formData.sharkTank === opt.val ? 'selected' : ''}`}>
                                    <input type="radio" name="sharkTank" value={opt.val} checked={formData.sharkTank === opt.val} onChange={handleChange} className="sr-only" />
                                    <span>{opt.label}</span>
                                </label>
                            ))}
                        </div>

                        {formData.sharkTank === 'yes' && (
                            <label className={`rules-checkbox ${formData.sharkTankRulesAccepted ? 'checked' : ''}`}>
                                <input type="checkbox" name="sharkTankRulesAccepted" checked={formData.sharkTankRulesAccepted} onChange={handleChange} />
                                <span>I have read and accept all the rules and regulations for Silicon Shark Tank. My submission will be original and not AI-generated or plagiarized.</span>
                            </label>
                        )}

                        <div className="form-actions">
                            <button type="button" className="btn btn-secondary" onClick={goBack}><ArrowLeft size={18} />Back</button>
                            <button type="button" className="btn btn-primary" onClick={goNext}>Next: Day 3 Events <ArrowRight size={18} /></button>
                        </div>
                    </div>
                )}

                {/* ═══ STEP 4 — Day 3 Events ═══ */}
                {step === 4 && (
                    <div className="form-step">
                        <div className="step-heading">
                            <Zap size={22} />
                            <div><h2>Day 3 Events</h2><p className="step-description">Thursday, 19 March 2026</p></div>
                        </div>

                        <div className="schedule-summary">
                            <div className="schedule-row highlight">
                                <span className="schedule-time">09:30 – 11:00 AM</span>
                                <span className="schedule-event">AI-Powered VLSI: Shaping Next-Gen Design Verification Engineers</span>
                                <span className="schedule-tag choose">Register Below</span>
                            </div>
                            <div className="schedule-row fixed">
                                <span className="schedule-time">Whole Day</span>
                                <span className="schedule-event">Technical Events &amp; Activities</span>
                                <span className="schedule-tag all">All</span>
                            </div>
                            <div className="schedule-row highlight">
                                <span className="schedule-time">After 12:00 PM</span>
                                <span className="schedule-event">Silicon Jackpot + Silent Gallery</span>
                                <span className="schedule-tag choose">Register Below</span>
                            </div>
                        </div>

                        {/* AI in VLSI opt-in */}
                        <div className="event-info-card" style={{ borderColor: 'rgba(167,139,250,0.35)', background: 'rgba(167,139,250,0.05)', marginBottom: '1.5rem' }}>
                            <div className="event-info-header">
                                <Info size={20} style={{ color: '#a78bfa' }} />
                                <h3 style={{ color: '#f1f5f9' }}>AI-Powered VLSI: Shaping the Next-Gen Design Verification Engineers</h3>
                                <span className="schedule-tag all" style={{ fontSize: '0.72rem' }}>09:30 – 11:00 AM</span>
                            </div>
                            <div className="event-info-body">
                                <p>Explore how Artificial Intelligence is transforming RTL design and verification workflows — covering AI-assisted verification, automated bug detection, AI-driven PPA prediction, and skills needed for next-gen VLSI engineers.</p>
                            </div>
                        </div>

                        <div className="section-label">
                            <Info size={16} /> Will you attend &ldquo;AI-Powered VLSI: Shaping the Next-Gen Design Verification Engineers&rdquo;? <span style={{ fontSize: '0.8em', color: 'rgba(148,163,184,0.8)', marginLeft: '6px' }}>(Optional)</span>
                        </div>
                        <div className="option-cards-row" style={{ marginBottom: '1.75rem' }}>
                            {[{ val: true, label: '✅  Yes, I will attend' }, { val: false, label: 'No / Undecided' }].map(opt => (
                                <label key={String(opt.val)} className={`option-card wide ${formData.aiInVlsi === opt.val ? 'selected' : ''}`}>
                                    <input type="radio" name="aiInVlsi" value={String(opt.val)}
                                        checked={formData.aiInVlsi === opt.val}
                                        onChange={() => setFormData(prev => ({ ...prev, aiInVlsi: opt.val }))}
                                        className="sr-only" />
                                    <span>{opt.label}</span>
                                </label>
                            ))}
                        </div>

                        <div className="event-info-card" style={{ borderColor: 'rgba(99,179,237,0.35)', background: 'rgba(99,179,237,0.05)' }}>
                            <div className="event-info-header">
                                <Zap size={20} style={{ color: '#60a5fa' }} />
                                <h3 style={{ color: '#f1f5f9' }}>Whole Day Technical Events</h3>
                                <span className="schedule-tag all" style={{ fontSize: '0.72rem' }}>Open to All</span>
                            </div>
                            <div className="event-info-body">
                                <p>Throughout Day 3, the following technical activities run in parallel — drop in any time during the day. No separate registration required.</p>
                                <div className="event-rounds">
                                    <div className="event-round" style={{ borderLeftColor: '#60a5fa' }}><strong>Spin the Wheel — Let the Logic Choose Your Challenge.</strong><span>Spin the wheel and tackle a randomly assigned technical challenge — every spin is a different test of your skills.</span></div>
                                    <div className="event-round" style={{ borderLeftColor: '#60a5fa' }}><strong>Circuit Puzzle — Design It Right or Watch It Fail.</strong><span>Piece together a working circuit from given components — one wrong connection and it all falls apart.</span></div>
                                    <div className="event-round" style={{ borderLeftColor: '#60a5fa' }}><strong>Cross the Words. Connect the Concepts.</strong><span>A technical crossword challenge — fill in the grid using clues from electronics, VLSI, and semiconductor theory.</span></div>
                                </div>
                                <div className="info-note small"><Info size={14} /><span>All of the above are included in your registration. Just show up!</span></div>
                            </div>
                        </div>

                        {/* Treasure Hunt */}
                        <div className="event-info-card treasure">
                            <div className="event-info-header">
                                <Zap size={20} />
                                <h3>The Silicon Jackpot — Logic-Driven Treasure Hunt</h3>
                                {!isTreasureHuntEligible && <span className="badge-restricted">🎓 1st, 2nd &amp; 3rd Year</span>}
                            </div>
                            <div className="event-info-body">
                                <p>"Decode the Logic. Hunt the Clues. Complete the Silicon." — A multi-stage technical treasure challenge.</p>
                                <div className="event-rounds">
                                    <div className="event-round"><strong>Round 1</strong><span>The Silicon Screening — Individual Flag Hunt (collect V→L→S→I flags)</span></div>
                                    <div className="event-round"><strong>Round 2</strong><span>The Logic Conquest — Team-Based Challenge</span></div>
                                    <div className="event-round"><strong>Round 3</strong><span>Kaun Banega Summit Samrat — FPGA-Based Quiz Finale (no coding required)</span></div>
                                </div>
                                <div className="info-note small"><Info size={14} /><span>🎯 Open to 1st, 2nd and 3rd year students. 4th year students may attend as observers only.</span></div>
                            </div>
                        </div>

                        <div className="section-label">
                            Are you a participant in the Treasure Hunt?<span className="required"> *</span>
                            {!isTreasureHuntEligible && <span className="not-eligible-tag">Not eligible — 4th year attends as observer only</span>}
                        </div>
                        <div className="option-cards-row">
                            {[{ val: 'yes', label: 'Yes, I will participate' }, { val: 'no', label: 'No' }].map(opt => (
                                <label key={opt.val} className={`option-card wide ${formData.treasureHunt === opt.val ? 'selected' : ''} ${opt.val === 'yes' && !isTreasureHuntEligible ? 'disabled-option' : ''}`}>
                                    <input type="radio" name="treasureHunt" value={opt.val} checked={formData.treasureHunt === opt.val}
                                        onChange={opt.val === 'yes' && !isTreasureHuntEligible ? undefined : handleChange}
                                        disabled={opt.val === 'yes' && !isTreasureHuntEligible} className="sr-only" />
                                    <span>{opt.label}</span>
                                </label>
                            ))}
                        </div>

                        {/* Silent Gallery */}
                        <div className="event-info-card gallery" style={{ marginTop: '1.75rem' }}>
                            <div className="event-info-header">
                                <Image size={20} />
                                <h3>Silicon Silent Gallery — Poster Presentation</h3>
                            </div>
                            <div className="event-info-body">
                                <p>Present your research or project as a poster. Open to all years.</p>
                                <div className="event-rounds">
                                    <div className="event-round"><strong>Team Size</strong><span>Maximum 3 members per team</span></div>
                                    <div className="event-round"><strong>Submission Deadline</strong><span>8 March 2026 (soft copy)</span></div>
                                    <div className="event-round"><strong>Topic &amp; Format</strong><span>Shared via official email after registration</span></div>
                                </div>
                                <div className="info-note small"><Info size={14} /><span>Final printed poster provided by organizing team after faculty approval.</span></div>
                            </div>
                        </div>

                        <div className="section-label">Are you a participant in the Silicon Silent Gallery? <span className="required">*</span></div>
                        <div className="option-cards-row">
                            {[{ val: 'yes', label: 'Yes, I will participate' }, { val: 'no', label: 'No' }].map(opt => (
                                <label key={opt.val} className={`option-card wide ${formData.silentGallery === opt.val ? 'selected' : ''}`}>
                                    <input type="radio" name="silentGallery" value={opt.val} checked={formData.silentGallery === opt.val} onChange={handleChange} className="sr-only" />
                                    <span>{opt.label}</span>
                                </label>
                            ))}
                        </div>

                        <div className="form-actions">
                            <button type="button" className="btn btn-secondary" onClick={goBack}><ArrowLeft size={18} />Back</button>
                            <button type="button" className="btn btn-primary" onClick={goNext}>Next: Payment <ArrowRight size={18} /></button>
                        </div>
                    </div>
                )}

                {/* ═══ STEP 5 — Payment & Submit ═══ */}
                {step === 5 && (
                    <form onSubmit={handleSubmit}>
                        <div className="form-step">
                            <div className="step-heading">
                                <CreditCard size={22} />
                                <div><h2>Payment &amp; Confirm</h2><p className="step-description">Pay ₹{REGISTRATION_FEE} and upload your receipt to complete registration.</p></div>
                            </div>

                            {TEST_MODE && (
                                <div className="test-mode-note" role="note">
                                    <Info size={18} />
                                    <p>
                                        <strong>Test environment.</strong> The slider opens a <strong>fake Razorpay</strong> page (no real money).
                                        &quot;Pay&quot; there with the same email (personal or university) or phone as this form, then copy the Payment ID and upload the PDF receipt it gives you.
                                        It also lists ready-made payments that must be rejected, to try each loophole.
                                    </p>
                                </div>
                            )}

                            {/* Summary */}
                            <RegistrationSummary
                                formData={formData}
                                collegeName={collegeName}
                                isTreasureHuntEligible={isTreasureHuntEligible}
                                onEdit={setStep}
                            />

                            <div className="payment-info-card">
                                <div className="fee-display">
                                    <span className="fee-label">Registration Fee</span>
                                    <span className="fee-amount">₹{REGISTRATION_FEE}</span>
                                </div>
                                <div className="fee-includes">
                                    <p>✓ Access to all 3 days of the summit</p>
                                    <p>✓ Certificate of participation</p>
                                    <p>✓ Workshop materials &amp; resources</p>
                                    <p>✓ Refreshments included</p>
                                </div>
                            </div>

                            <div className="payment-guidelines">
                                <h3>📋 Payment Steps</h3>
                                <ol>
                                    <li>Click <strong>"Pay ₹{REGISTRATION_FEE}"</strong> below to open the Razorpay page.</li>
                                    <li>On that page, use <strong>the same personal email, university email or phone number as in this form</strong>. Your payment is checked against your details, so a payment made by someone else won&apos;t be accepted.</li>
                                    <li>Complete payment via UPI, debit/credit card, or net banking.</li>
                                    <li>You will receive a <strong>PDF receipt</strong> by email.</li>
                                    <li>Note the <strong>Payment ID</strong> (starts with <code>pay_</code>).</li>
                                    <li>Enter the Payment ID and upload the PDF receipt below, then submit.</li>
                                </ol>
                            </div>

                            <div className="payment-actions">
                                <SlideCommit
                                    label={`Slide to pay ₹${REGISTRATION_FEE}`}
                                    doneLabel="Payment page opened"
                                    errorLabel="Could not open payment"
                                    onConfirm={openPaymentPage}
                                    trackColor="#0B2E20"
                                    handleColor={editionColor('#F4EFE4')}
                                    successColor={editionColor('#6DC49E')}
                                    width={300}
                                    height={58}
                                    radius={29}
                                    holdMs={2200}
                                    className="register-slide-pay"
                                />
                                <p className="payment-fallback">
                                    Didn&apos;t open? <a href={PAYMENT_LINK} target="_blank" rel="noopener noreferrer">Open the payment page <ExternalLink size={13} /></a>
                                </p>
                            </div>

                            <div className="payment-note">
                                <Info size={20} />
                                <p><strong>Important:</strong> Save your PDF receipt and Payment ID. You'll need both below.</p>
                            </div>

                            <div className="form-grid" style={{ marginTop: '1.5rem' }}>
                                <div className="input-group full-width">
                                    <label>Payment ID <span className="required">*</span></label>
                                    <input type="text" name="paymentId" value={formData.paymentId} onChange={handleChange} placeholder="e.g., pay_xxxxxxxxxxxxx" className="input" autoComplete="off" />
                                    <small className="input-hint">Find this in your Razorpay payment receipt (PDF or app screenshot)</small>
                                </div>

                                <div className="input-group full-width">
                                    <label>Payment Receipt <span className="required">*</span></label>
                                    <div className="file-upload-area">
                                        {/* accept PDF + image/* so iOS users can use camera/photo library or choose PDF */}
                                        <input type="file" id="pdfReceipt" accept=".pdf,image/*" onChange={handlePdfUpload} className="file-input" />
                                        <label htmlFor="pdfReceipt" className="file-upload-label">
                                            <Upload size={24} />
                                            <span>{formData.pdfFile ? formData.pdfFile.name : 'Click to upload receipt (PDF or screenshot)'}</span>
                                            <small>PDF or image · Max 10 MB</small>
                                        </label>
                                    </div>
                                    {formData.pdfFile && (
                                        <div className="file-preview">
                                            <CheckCircle size={16} />
                                            <span>{formData.pdfFile.name} ({(formData.pdfFile.size / 1024).toFixed(1)} KB)</span>
                                        </div>
                                    )}
                                </div>
                            </div>

                            <div className="form-actions">
                                <button type="button" className="btn btn-secondary" onClick={goBack} disabled={loading}><ArrowLeft size={18} />Back</button>
                                <button type="submit" className="btn btn-primary" disabled={loading}>
                                    {loading ? <><span className="spinner" />{loadingMessage || 'Submitting...'}</> : <>Complete Registration <CheckCircle size={18} /></>}
                                </button>
                            </div>
                        </div>
                    </form>
                )}
            </div>
        </div>
    );
};

export default Register;
