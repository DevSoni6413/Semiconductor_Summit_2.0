import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { UserPlus, X } from 'lucide-react'
import api from '../../services/api'

const BLANK = { role: 'faculty', name: '', email: '', department: 'Electronics & Communication' }

/** Creates a faculty or coordinator account; the server emails them their sign-in details. */
const AddStaffModal = ({ onClose, onAdded }) => {
    const [form, setForm] = useState(BLANK)
    const [saving, setSaving] = useState(false)
    const [error, setError] = useState('')
    const [result, setResult] = useState(null)   // { user, emailSent, password? }
    const change = (field) => (e) => setForm(prev => ({ ...prev, [field]: e.target.value }))

    useEffect(() => {
        const onKey = (e) => { if (e.key === 'Escape') onClose() }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
    }, [onClose])

    const save = async (e) => {
        e.preventDefault()
        setSaving(true)
        setError('')
        try {
            const { data } = await api.post('/users/staff', form)
            setResult(data)
            onAdded(data.user)
        } catch (err) {
            setError(err.response?.data?.error || 'Could not create the account. Please try again.')
        } finally {
            setSaving(false)
        }
    }

    return createPortal(
        // Not closed by a click outside, so a password shown here isn't lost by accident
        <div className="modal-overlay">
            <div className="modal-content" role="dialog" aria-modal="true" aria-labelledby="add-staff-title">
                <button className="modal-close" onClick={onClose} aria-label="Close"><X size={24} /></button>
                {result ? (
                    <>
                        <h3 id="add-staff-title"><UserPlus size={22} /> Account created</h3>
                        {result.emailSent ? (
                            <p>We emailed the sign-in details to <strong>{result.user.email}</strong>. {result.user.name} will choose a new password at the first sign-in.</p>
                        ) : (
                            <>
                                <p>The account is ready, but <strong>the email could not be sent</strong>. Give these to {result.user.name} privately. The password is shown only once.</p>
                                <p>Email: <strong>{result.user.email}</strong><br />Temporary password: <strong><code>{result.password}</code></strong></p>
                            </>
                        )}
                        <div className="modal-actions">
                            <button type="button" className="btn btn-primary" onClick={onClose}>Done</button>
                        </div>
                    </>
                ) : (
                    <form onSubmit={save}>
                        <h3 id="add-staff-title"><UserPlus size={22} /> Add faculty or coordinator</h3>
                        <p className="text-muted">They get an email with a temporary password.</p>
                        <div className="input-group">
                            <label htmlFor="staff-role">Role</label>
                            <select id="staff-role" className="input" value={form.role} onChange={change('role')}>
                                <option value="faculty">Faculty (can manage everything)</option>
                                <option value="coordinator">Coordinator</option>
                            </select>
                        </div>
                        <div className="input-group">
                            <label htmlFor="staff-name">Full name</label>
                            <input id="staff-name" type="text" className="input" required maxLength={100} placeholder="Dr. Asha Patel" value={form.name} onChange={change('name')} autoFocus />
                        </div>
                        <div className="input-group">
                            <label htmlFor="staff-email">Email</label>
                            <input id="staff-email" type="email" className="input" required maxLength={200} value={form.email} onChange={change('email')} />
                        </div>
                        <div className="input-group">
                            <label htmlFor="staff-department">Department (optional)</label>
                            <input id="staff-department" type="text" className="input" maxLength={100} value={form.department} onChange={change('department')} />
                        </div>
                        {error && <p className="gallery-viewer-error" role="alert">{error}</p>}
                        <div className="modal-actions">
                            <button type="button" className="btn btn-secondary" onClick={onClose}>Cancel</button>
                            <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Creating...' : 'Create and email'}</button>
                        </div>
                    </form>
                )}
            </div>
        </div>,
        document.body
    )
}

export default AddStaffModal
