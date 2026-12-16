import ProfileCard from './reactbits/ProfileCard';
import './SpeakerCard.css';

// Bottle-green glass frame and cream text, so the card belongs to the site
const CARD_THEME = {
    '--pc-frame': 'rgba(var(--rgb-panel), 0.72)',
    '--pc-frame-edge': 'rgba(var(--rgb-offwhite), 0.1)',
    '--pc-frame-highlight': 'rgba(var(--rgb-offwhite), 0.07)',
    '--pc-frame-shadow': '0 22px 44px -20px rgba(2, 12, 8, 0.85), 0 6px 16px -8px rgba(2, 12, 8, 0.55)',
    '--pc-tile-edge': 'rgba(var(--rgb-offwhite), 0.08)',
    '--pc-tile-highlight': 'rgba(var(--rgb-offwhite), 0.1)',
    '--pc-ink': 'var(--c-cream)',
    '--pc-muted': 'rgba(var(--rgb-cream), 0.62)',
};

/**
 * A speaker or panelist photo card: tilts toward the pointer and catches the
 * light through a fine chip pattern. Name and role sit on the photo.
 */
const SpeakerCard = ({ name, role, photo, size = 'md' }) => (
    <ProfileCard
        className={`speaker-card speaker-card--${size}`}
        name={name ?? ''}
        title={role ?? ''}
        avatarUrl={photo}
        iconUrl="/images/patterns/chip-pattern.svg"
        showUserInfo={false}
        backdropColor="#0B2E20"
        holo={0.35}
        glare={0.3}
        tiltStrength={7}
        parallax={5}
        radius={16}
        intro={false}
        style={CARD_THEME}
    />
);

export default SpeakerCard;
