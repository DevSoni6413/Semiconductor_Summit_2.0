import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { ChevronLeft, ChevronRight, ExternalLink, Pencil, X } from 'lucide-react'
import api from '../../services/api'

const CATEGORIES = [
    ['event', 'Event'], ['workshop', 'Workshop'], ['networking', 'Networking'],
    ['venue', 'Venue'], ['speaker', 'Speaker'], ['other', 'Other'],
]

/** A gallery photo at full size, with its details, which can be edited here. */
const GalleryImageModal = ({ image, startEditing, onClose, onSaved, onPrevious, onNext }) => {
    const [form, setForm] = useState(startEditing ? image : null)   // null = viewing
    const [saving, setSaving] = useState(false)
    const [error, setError] = useState('')
    const editing = form !== null
    const change = (field) => (e) => setForm(prev => ({ ...prev, [field]: e.target.value }))

    useEffect(() => {
        const onKey = (e) => {
            if (e.key === 'Escape') onClose()
            if (editing) return
            if (e.key === 'ArrowLeft') onPrevious?.()
            if (e.key === 'ArrowRight') onNext?.()
        }
        window.addEventListener('keydown', onKey)
        return () => window.removeEventListener('keydown', onKey)
    }, [editing, onClose, onPrevious, onNext])

    const save = async (e) => {
        e.preventDefault()
        setSaving(true)
        setError('')
        try {
            const { data } = await api.put(`/gallery/${image._id}`, {
                title: form.title.trim(),
                description: (form.description || '').trim(),
                category: form.category,
            })
            onSaved(data)
            setForm(null)
        } catch (err) {
            setError(err.response?.data?.error || 'Could not save the changes. Please try again.')
        } finally {
            setSaving(false)
        }
    }

    return createPortal(
        <div className="modal-overlay" onClick={editing ? undefined : onClose}>
            <div className="modal-content gallery-viewer" role="dialog" aria-modal="true" aria-label={image.title} onClick={e => e.stopPropagation()}>
                <button className="modal-close" onClick={onClose} aria-label="Close"><X size={24} /></button>
                <div className="gallery-viewer-image">
                    <img src={image.url} alt={image.title} />
                    {!editing && onPrevious && (
                        <button className="gallery-viewer-nav is-previous" onClick={onPrevious} aria-label="Previous photo"><ChevronLeft size={24} /></button>
                    )}
                    {!editing && onNext && (
                        <button className="gallery-viewer-nav is-next" onClick={onNext} aria-label="Next photo"><ChevronRight size={24} /></button>
                    )}
                </div>

                {editing ? (
                    <form onSubmit={save}>
                        <div className="input-group">
                            <label htmlFor="gallery-title">Title</label>
                            <input id="gallery-title" type="text" className="input" required maxLength={120} value={form.title} onChange={change('title')} autoFocus />
                        </div>
                        <div className="input-group">
                            <label htmlFor="gallery-description">Description (optional)</label>
                            <textarea id="gallery-description" className="input" rows={2} maxLength={500} value={form.description || ''} onChange={change('description')} />
                        </div>
                        <div className="input-group">
                            <label htmlFor="gallery-category">Category</label>
                            <select id="gallery-category" className="input" value={form.category} onChange={change('category')}>
                                {CATEGORIES.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                            </select>
                        </div>
                        {error && <p className="gallery-viewer-error" role="alert">{error}</p>}
                        <div className="modal-actions">
                            <button type="button" className="btn btn-secondary" onClick={() => { setForm(null); setError('') }}>Cancel</button>
                            <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving...' : 'Save Changes'}</button>
                        </div>
                    </form>
                ) : (
                    <>
                        <div className="gallery-viewer-title">
                            <h3>{image.title}</h3>
                            <span className="badge badge-info">{image.category}</span>
                        </div>
                        {image.description && <p>{image.description}</p>}
                        <div className="modal-actions">
                            <a className="btn btn-secondary" href={image.url} target="_blank" rel="noopener noreferrer"><ExternalLink size={16} /> Open Original</a>
                            <button type="button" className="btn btn-primary" onClick={() => setForm(image)}><Pencil size={16} /> Edit Details</button>
                        </div>
                    </>
                )}
            </div>
        </div>,
        document.body
    )
}

export default GalleryImageModal
