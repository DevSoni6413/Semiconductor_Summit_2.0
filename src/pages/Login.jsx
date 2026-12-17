import { useState, useEffect, useRef } from 'react'
import { Link, useNavigate, useLocation } from 'react-router-dom'
import { Cpu, Mail, Lock, ArrowRight, AlertCircle, Eye, EyeOff, CheckCircle } from 'lucide-react'
import { useAuth } from '../context/AuthContext'
import api from '../services/api'
import AuthLayout from '../components/auth/AuthLayout'
import { useEdition } from '../lib/edition'
import './Login.css'

const Login = () => {
    const [email, setEmail] = useState('')
    const [password, setPassword] = useState('')
    const [showPassword, setShowPassword] = useState(false)
    const [error, setError] = useState('')
    const [loading, setLoading] = useState(false)

    // Forgot password: emails a temporary password to the account's email
    const [showForgotModal, setShowForgotModal] = useState(false)
    const [forgotEmail, setForgotEmail] = useState('')
    const [forgotStatus, setForgotStatus] = useState({ loading: false, sent: false, error: '' })

    // mustChangePassword modal state (shown after first login with a temp password)
    const [showChangePwdModal, setShowChangePwdModal] = useState(false)
    const [changePwdNew, setChangePwdNew] = useState('')
    const [changePwdConfirm, setChangePwdConfirm] = useState('')
    const [showChangePwdNew, setShowChangePwdNew] = useState(false)
    const [changePwdStatus, setChangePwdStatus] = useState({ loading: false, error: '' })
    const [pendingRedirect, setPendingRedirect] = useState('/')
    const [slowConnection, setSlowConnection] = useState(false)
    const slowTimer = useRef(null)

    // Pre-warm the Render server as soon as the login page loads.
    // Render free tier sleeps after 15 min; pinging /health wakes it in the background
    // so it's ready by the time the user finishes typing and hits Sign In.
    useEffect(() => {
        api.get('/health').catch(() => {}) // fire-and-forget, ignore errors
    }, [])

    const { login } = useAuth()
    const edition = useEdition()
    const navigate = useNavigate()
    const location = useLocation()

    const handleSubmit = async (e) => {
        e.preventDefault()
        setError('')
        setLoading(true)
        setSlowConnection(false)

        // After 5 s of waiting, show a 'server is starting up' hint
        slowTimer.current = setTimeout(() => setSlowConnection(true), 5000)

        if (!email || !password) {
            clearTimeout(slowTimer.current)
            setError('Please enter both email and password')
            setLoading(false)
            return
        }

        try {
            const result = await login(email, password)

            if (result.success) {
                const dashboardRoutes = {
                    participant: '/dashboard/participant',
                    coordinator: '/dashboard/coordinator',
                    faculty: '/dashboard/faculty'
                }
                const redirectTo = dashboardRoutes[result.user.role] || '/'

                // If the account has a temporary password, show change-password
                // modal before letting them into the dashboard.
                if (result.user.mustChangePassword) {
                    setPendingRedirect(redirectTo)
                    setShowChangePwdModal(true)
                } else {
                    navigate(redirectTo, { replace: true })
                }
            } else {
                setError(result.error || 'Invalid credentials')
            }
        } catch (err) {
            setError('An error occurred. Please try again.')
        }

        clearTimeout(slowTimer.current)
        setSlowConnection(false)
        setLoading(false)
    }

    const openForgot = () => {
        setForgotEmail(email)
        setForgotStatus({ loading: false, sent: false, error: '' })
        setShowForgotModal(true)
    }

    const closeForgot = () => setShowForgotModal(false)

    const handleForgotPassword = async (e) => {
        e.preventDefault()
        setForgotStatus({ loading: true, sent: false, error: '' })
        try {
            await api.post('/auth/forgot-password', { email: forgotEmail })
            setForgotStatus({ loading: false, sent: true, error: '' })
        } catch (err) {
            const message = err.response?.data?.error || 'Something went wrong. Please try again.'
            setForgotStatus({ loading: false, sent: false, error: message })
        }
    }

    const handleChangePwd = async (e) => {
        e.preventDefault()
        if (changePwdNew.length < 8) {
            setChangePwdStatus({ loading: false, error: 'Password must be at least 8 characters' })
            return
        }
        if (changePwdNew !== changePwdConfirm) {
            setChangePwdStatus({ loading: false, error: 'Passwords do not match' })
            return
        }
        setChangePwdStatus({ loading: true, error: '' })
        try {
            await api.put('/auth/change-password', { newPassword: changePwdNew })
            setShowChangePwdModal(false)
            navigate(pendingRedirect, { replace: true })
        } catch (err) {
            const msg = err.response?.data?.error || 'Failed to change password. Please try again.'
            setChangePwdStatus({ loading: false, error: msg })
        }
    }

    return (
        <>
            <AuthLayout
                title="Sign in to your account"
                subtitle="Enter your email below to sign in"
                quote="Welcome back. The circuit continues."
            >
                <form onSubmit={handleSubmit} className="login-form">
                    {error && (
                        <div className="login-error">
                            <AlertCircle size={18} />
                            <span>{error}</span>
                        </div>
                    )}

                    <div className="input-group">
                        <label htmlFor="email">Email Address</label>
                        <div className="input-wrapper">
                            <Mail size={18} className="input-icon" />
                            <input
                                type="email"
                                id="email"
                                className="input"
                                placeholder="Enter your email"
                                value={email}
                                onChange={(e) => setEmail(e.target.value)}
                                autoComplete="email"
                            />
                        </div>
                    </div>

                    <div className="input-group">
                        <div className="label-row">
                            <label htmlFor="password">Password</label>
                            <button
                                type="button"
                                className="forgot-password-link"
                                onClick={openForgot}
                            >
                                Forgot Password?
                            </button>
                        </div>
                        <div className="input-wrapper">
                            <Lock size={18} className="input-icon" />
                            <input
                                type={showPassword ? 'text' : 'password'}
                                id="password"
                                className="input"
                                placeholder="Enter your password"
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                autoComplete="current-password"
                            />
                            <button
                                type="button"
                                className="password-toggle"
                                onClick={() => setShowPassword(!showPassword)}
                                aria-label={showPassword ? 'Hide password' : 'Show password'}
                            >
                                {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                            </button>
                        </div>
                    </div>

                    <button
                        type="submit"
                        className="btn btn-primary btn-lg login-btn"
                        disabled={loading}
                    >
                        {loading ? (
                            <span className="loading-spinner-small"></span>
                        ) : (
                            <>
                                Sign In
                                <ArrowRight size={20} />
                            </>
                        )}
                    </button>

                    {/* Shown after 5 s — reassures users the server is just warming up */}
                    {slowConnection && (
                        <p style={{
                            marginTop: '12px', fontSize: '13px', color: '#94a3b8',
                            textAlign: 'center', lineHeight: 1.5
                        }}>
                            ⏳ The server is starting up. This happens after a period of inactivity.<br />
                            <strong>Please wait, do not refresh the page.</strong>
                        </p>
                    )}
                </form>

                <p className="auth-switch">
                    Don&apos;t have an account?<Link to={edition.to('/register')}>Sign up</Link>
                </p>

                <div className="auth-divider">Need help?</div>
                <p className="auth-note">
                    {edition.is3
                        ? 'Registration for Summit 3.0 opens soon.'
                        : 'Registration for Summit 2.0 has closed.'}{' '}
                    <Link to={edition.to('/contact')}>Contact us</Link>
                </p>
                <Link to={edition.to('/')} className="auth-back">← Back to Home</Link>
            </AuthLayout>

            {/* Forgot Password: email a temporary password */}
            {showForgotModal && (
                <div className="modal-overlay" onClick={closeForgot}>
                    <div
                        className="modal-content forgot-password-modal"
                        role="dialog"
                        aria-modal="true"
                        aria-labelledby="forgot-title"
                        onClick={(e) => e.stopPropagation()}
                    >
                        <button className="modal-close" aria-label="Close" onClick={closeForgot}>
                            &times;
                        </button>

                        {forgotStatus.sent ? (
                            <div className="forgot-success">
                                <CheckCircle size={48} className="success-icon" />
                                <h3 id="forgot-title">Check your email</h3>
                                <p>
                                    If an account exists for <strong>{forgotEmail}</strong>, we have sent it a
                                    temporary password. Sign in with it within 30 minutes, then choose a new
                                    password. Can&apos;t find the email? Check your spam folder.
                                </p>
                                <button type="button" className="btn btn-primary" onClick={closeForgot}>
                                    Back to sign in
                                </button>
                            </div>
                        ) : (
                            <>
                                <div className="modal-header">
                                    <div className="modal-icon-wrapper">
                                        <Lock size={24} />
                                    </div>
                                    <h2 id="forgot-title">Forgot your password?</h2>
                                    <p>Enter the email you registered with. We&apos;ll email you a temporary password.</p>
                                </div>

                                <form onSubmit={handleForgotPassword}>
                                    {forgotStatus.error && (
                                        <div className="login-error">
                                            <AlertCircle size={18} />
                                            <span>{forgotStatus.error}</span>
                                        </div>
                                    )}

                                    <div className="input-group">
                                        <label htmlFor="forgot-email">Registered email address</label>
                                        <div className="input-wrapper">
                                            <Mail size={18} className="input-icon" />
                                            <input
                                                type="email"
                                                id="forgot-email"
                                                className="input"
                                                placeholder="you@example.com"
                                                value={forgotEmail}
                                                onChange={(e) => setForgotEmail(e.target.value)}
                                                autoComplete="email"
                                                required
                                            />
                                        </div>
                                    </div>

                                    <button type="submit" className="btn btn-primary" disabled={forgotStatus.loading}>
                                        {forgotStatus.loading ? 'Sending…' : 'Email me a new password'}
                                    </button>
                                </form>
                                <p className="forgot-help">
                                    No longer have that email? <Link to={edition.to('/contact')}>Contact the organisers</Link>
                                </p>
                            </>
                        )}
                    </div>
                </div>
            )}

            {/* Must-Change-Password Modal — shown when mustChangePassword === true after login */}
            {showChangePwdModal && (
                <div className="modal-overlay">
                    <div className="modal-content forgot-password-modal">
                        <div className="modal-header">
                            <div className="modal-icon-wrapper">
                                <Lock size={24} />
                            </div>
                            <h2>Set Your Password</h2>
                            <p>Your account has a temporary password. Please create a new password before continuing.</p>
                        </div>

                        <form onSubmit={handleChangePwd}>
                            {changePwdStatus.error && (
                                <div className="login-error">
                                    <AlertCircle size={18} />
                                    <span>{changePwdStatus.error}</span>
                                </div>
                            )}

                            <div className="input-group">
                                <label htmlFor="change-new-password">New Password</label>
                                <div className="input-wrapper">
                                    <Lock size={18} className="input-icon" />
                                    <input
                                        type={showChangePwdNew ? 'text' : 'password'}
                                        id="change-new-password"
                                        className="input"
                                        placeholder="Minimum 8 characters"
                                        value={changePwdNew}
                                        onChange={(e) => setChangePwdNew(e.target.value)}
                                        required
                                        minLength={8}
                                        autoFocus
                                    />
                                    <button type="button" className="password-toggle"
                                        onClick={() => setShowChangePwdNew(v => !v)}
                                        aria-label={showChangePwdNew ? 'Hide password' : 'Show password'}>
                                        {showChangePwdNew ? <EyeOff size={18} /> : <Eye size={18} />}
                                    </button>
                                </div>
                            </div>

                            <div className="input-group">
                                <label htmlFor="change-confirm-password">Confirm New Password</label>
                                <div className="input-wrapper">
                                    <Lock size={18} className="input-icon" />
                                    <input
                                        type="password"
                                        id="change-confirm-password"
                                        className="input"
                                        placeholder="Re-enter your new password"
                                        value={changePwdConfirm}
                                        onChange={(e) => setChangePwdConfirm(e.target.value)}
                                        required
                                    />
                                </div>
                            </div>

                            <button
                                type="submit"
                                className="btn btn-primary"
                                disabled={changePwdStatus.loading}
                            >
                                {changePwdStatus.loading ? 'Saving...' : 'Save Password & Continue'}
                            </button>
                        </form>
                    </div>
                </div>
            )}
        </>
    )
}

export default Login
