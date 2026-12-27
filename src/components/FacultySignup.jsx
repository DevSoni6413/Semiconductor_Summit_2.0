import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { AlertCircle, ArrowLeft, ArrowRight, GraduationCap, Presentation } from 'lucide-react'
import api from '../services/api'
import { useAuth } from '../context/AuthContext'
import { useEdition } from '../lib/edition'
import ParticleField from './ParticleField'

const Page = ({ back, title, children }) => {
    const edition = useEdition()
    return (
        <div className="register-page" style={{ position: 'relative', overflow: 'hidden' }}>
            <div className="hero-bg"><div className="hero-grid" /><div className="hero-glow hero-glow-1" /><div className="hero-glow hero-glow-2" /><ParticleField count={40} /></div>
            <div className="register-container" style={{ position: 'relative', zIndex: 1 }}>
                <Link to={back.to} className="back-link"><ArrowLeft size={20} />{back.label}</Link>
                <div className="register-header">
                    <h1>{title} <span className="text-gradient">{edition.name}</span></h1>
                    <p>CHARUSAT Campus · {edition.datesLong}</p>
                    <p className="register-signin">Already have an account? <Link to={edition.to('/login')}>Sign in</Link></p>
                </div>
                {children}
            </div>
        </div>
    )
}

/** First page of sign-up: participants choose events and pay, faculty only sign in with Google. */
export const SignupChoice = () => {
    const edition = useEdition()
    return (
        <Page back={{ to: edition.to('/'), label: 'Back to Home' }} title="Join">
            <h2 className="signup-choice-question">How are you joining?</h2>
            <div className="signup-choice">
                <Link to="?as=participant" className="signup-choice-card">
                    <GraduationCap size={34} aria-hidden="true" />
                    <strong>I&apos;m a participant</strong>
                    <span>Choose your events for each day and pay the registration fee.</span>
                    <em>Register <ArrowRight size={16} /></em>
                </Link>
                <Link to="?as=faculty" className="signup-choice-card">
                    <Presentation size={34} aria-hidden="true" />
                    <strong>I&apos;m CHARUSAT faculty</strong>
                    <span>Get your dashboard account with your college Google account. No events and no fee.</span>
                    <em>Continue <ArrowRight size={16} /></em>
                </Link>
            </div>
        </Page>
    )
}

let googleScript = null
const loadGoogle = () => {
    googleScript ??= new Promise((resolve, reject) => {
        const script = document.createElement('script')
        script.src = 'https://accounts.google.com/gsi/client'
        script.onload = resolve
        script.onerror = () => { googleScript = null; script.remove(); reject(new Error('Google did not load')) }
        document.head.appendChild(script)
    })
    return googleScript
}

/** Google's own button. The person types their password on Google's page, never here. */
const GoogleButton = ({ clientId, onCredential, onError }) => {
    const holder = useRef(null)
    useEffect(() => {
        let gone = false
        loadGoogle().then(() => {
            if (gone || !holder.current) return
            const { id } = window.google.accounts
            id.initialize({ client_id: clientId, hd: 'charusat.ac.in', callback: ({ credential }) => onCredential(credential) })
            id.renderButton(holder.current, { theme: 'outline', size: 'large', text: 'continue_with', width: 280 })
        }).catch(() => { if (!gone) onError('Google sign-in could not load. Check your internet and refresh the page.') })
        return () => { gone = true }
    }, [clientId, onCredential, onError])
    return <div className="google-button" ref={holder} />
}

const FacultySignup = () => {
    const navigate = useNavigate()
    const { login } = useAuth()
    const [setup, setSetup] = useState(null)       // { open, clientId } from the server
    const [credential, setCredential] = useState('')
    const [person, setPerson] = useState(null)     // { name, email } once Google confirmed it
    const [passwords, setPasswords] = useState({ first: '', second: '' })
    const [busy, setBusy] = useState(false)
    const [error, setError] = useState('')
    const problem = (err) => setError(err.response?.data?.error || 'Something went wrong. Please try again.')

    useEffect(() => {
        api.get('/faculty-signup').then(({ data }) => setSetup(data)).catch(() => setError('Could not reach the server. Please refresh the page.'))
    }, [])

    const checkRef = useRef(null)
    checkRef.current = async (token) => {
        setError('')
        setBusy(true)
        try {
            const { data } = await api.post('/faculty-signup', { credential: token })
            setCredential(token)
            setPerson(data)
        } catch (err) { problem(err) } finally { setBusy(false) }
    }
    // Stays the same function, so Google's button isn't drawn again
    const [onCredential] = useState(() => (token) => checkRef.current(token))

    const create = async (e) => {
        e.preventDefault()
        if (passwords.first !== passwords.second) return setError('The two passwords do not match.')
        setError('')
        setBusy(true)
        try {
            await api.post('/faculty-signup', { credential, password: passwords.first })
            const result = await login(person.email, passwords.first)
            navigate(result.success ? '/dashboard/faculty' : '/summit-3/login', { replace: true })
        } catch (err) {
            if (err.response?.status === 401) setPerson(null)   // waited too long: sign in with Google again
            problem(err)
            setBusy(false)
        }
    }

    return (
        <Page back={{ to: '?', label: 'Back' }} title="Faculty account for">
            <div className="form-step faculty-signup">
                <div className="step-heading">
                    <Presentation size={22} />
                    <div>
                        <h2>{person ? `Welcome, ${person.name}` : 'Confirm you are faculty'}</h2>
                        <p className="step-description">
                            {person
                                ? <>Google confirmed <strong>{person.email}</strong>. Now choose a password for this website.</>
                                : 'Sign in with your CHARUSAT faculty Google account. You type your password on Google\'s page, and this website never sees it.'}
                        </p>
                    </div>
                </div>
                {error && <div className="error-message" role="alert"><AlertCircle size={20} /><span>{error}</span></div>}

                {person ? (
                    <form onSubmit={create}>
                        <input type="hidden" autoComplete="username" value={person.email} readOnly />
                        <div className="form-grid">
                            <div className="input-group">
                                <label htmlFor="faculty-password">New password</label>
                                <input id="faculty-password" className="input" type="password" autoComplete="new-password" required minLength={8} maxLength={72} value={passwords.first} onChange={(e) => setPasswords(p => ({ ...p, first: e.target.value }))} />
                                <small>At least 8 characters. Don&apos;t reuse your Google password.</small>
                            </div>
                            <div className="input-group">
                                <label htmlFor="faculty-password-again">Type it again</label>
                                <input id="faculty-password-again" className="input" type="password" autoComplete="new-password" required value={passwords.second} onChange={(e) => setPasswords(p => ({ ...p, second: e.target.value }))} />
                            </div>
                        </div>
                        <button type="submit" className="btn btn-primary faculty-signup-submit" disabled={busy}>
                            {busy ? 'Creating your account...' : 'Create my account'}
                        </button>
                    </form>
                ) : setup && !setup.open ? (
                    <p className="faculty-signup-wait">Faculty sign-up is not open yet.</p>
                ) : setup && (
                    <>
                        <GoogleButton clientId={setup.clientId} onCredential={onCredential} onError={setError} />
                        {busy && <p className="faculty-signup-wait" role="status">Checking...</p>}
                    </>
                )}
            </div>
        </Page>
    )
}

export default FacultySignup
