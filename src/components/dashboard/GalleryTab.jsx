import { useState } from 'react'
import { Image, ImagePlus, Pencil, Trash2 } from 'lucide-react'
import GalleryImageModal from './GalleryImageModal'

const GalleryTab = ({
    galleryImages,
    loading,
    actionLoading,
    setGalleryUploadModal,
    handleDeleteGalleryImage,
    onImageSaved
}) => {
    const [open, setOpen] = useState(null)   // { id, editing } of the photo being viewed
    const index = open ? galleryImages.findIndex(img => img._id === open.id) : -1
    const show = (i) => setOpen({ id: galleryImages[i]._id, editing: false })

    return (
    <section className="dashboard-section">
        <div className="section-header">
            <h2><Image size={20} /> Gallery Management</h2>
            <button
                className="btn btn-primary"
                onClick={() => setGalleryUploadModal(true)}
            >
                <ImagePlus size={18} />
                Upload Images
            </button>
        </div>

        <div className="gallery-grid">
            {loading ? (
                <div className="loading-state">Loading gallery...</div>
            ) : galleryImages.length === 0 ? (
                <div className="empty-state">
                    <Image size={48} />
                    <p>No images in gallery yet</p>
                    <button
                        className="btn btn-primary"
                        onClick={() => setGalleryUploadModal(true)}
                    >
                        Upload First Image
                    </button>
                </div>
            ) : (
                galleryImages.map(img => (
                    <div key={img._id} className="gallery-card">
                        <button
                            type="button"
                            className="gallery-image gallery-image-open"
                            onClick={() => setOpen({ id: img._id, editing: false })}
                            aria-label={`View ${img.title}`}
                        >
                            <img src={img.thumbnailUrl || img.url} alt="" />
                        </button>
                        <div className="gallery-info">
                            <h4>{img.title}</h4>
                            <span className="badge badge-info">{img.category}</span>
                        </div>
                        <div className="gallery-actions">
                            <button
                                className="btn-icon btn-warning"
                                onClick={() => setOpen({ id: img._id, editing: true })}
                                title="Edit Details"
                                aria-label={`Edit ${img.title}`}
                            >
                                <Pencil size={16} />
                            </button>
                            <button
                                className="btn-icon btn-danger"
                                onClick={() => handleDeleteGalleryImage(img._id)}
                                disabled={actionLoading === img._id}
                                title="Delete Image"
                            >
                                <Trash2 size={16} />
                            </button>
                        </div>
                    </div>
                ))
            )}
        </div>

        {index >= 0 && (
            <GalleryImageModal
                image={galleryImages[index]}
                startEditing={open.editing}
                onClose={() => setOpen(null)}
                onSaved={onImageSaved}
                onPrevious={index > 0 ? () => show(index - 1) : undefined}
                onNext={index < galleryImages.length - 1 ? () => show(index + 1) : undefined}
            />
        )}
    </section>
    )
}

export default GalleryTab
