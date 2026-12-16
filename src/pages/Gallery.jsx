import { useState, useEffect } from 'react';
import { Camera, Calendar, Sparkles } from 'lucide-react';
import Footer from '../components/Footer';
import GooeyTabs from '../components/GooeyTabs';
import ParticleField from '../components/ParticleField';
import { scrollToTarget } from '../lib/lenis';
import CircularGallery from '../components/reactbits/CircularGallery';
import './Gallery.css';
import { editionColor } from '../lib/edition'

// ── Data ─────────────────────────────────────────────────────────────────────
// size: 'feature' (2×2), 'wide' (2×1), 'tall' (1×2, portrait shots); default 1×1

const GALLERY_DAYS = [
    {
        id: 'day-1',
        label: 'Day 1',
        date: 'Tuesday, March 17, 2026',
        color: '#6DC49E',
        title: 'Panel discussion and workshops',
        description: 'Day 1 opened with the lamp lighting and an industry panel on fabless semiconductor innovation, from RTL to ASIC and SoC implementation. In the afternoon, two hands-on workshops ran in parallel: industry-ready RTL with self-checking testbenches, and getting started with Verilog and FPGA.',
        events: ['Industry Panel Discussion', 'RTL & Testbench Workshop', 'Verilog & FPGA Workshop'],
        photos: [
            { src: '01-inauguration-lamp-lighting.jpg', title: 'Lamp lighting with the industry panelists', event: 'Inauguration', size: 'feature' },
            { src: '02-industry-panel-discussion.jpg', title: 'The industry panel in session', event: 'Panel Discussion' },
            { src: '03-packed-seminar-hall.jpg', title: 'Guests and students in the seminar hall', event: 'Panel Discussion' },
            { src: '04-panelist-felicitation.jpg', title: 'Felicitation of a panelist', event: 'Panel Discussion' },
            { src: '05-guests-with-team.jpg', title: 'Panelists with the organizing team', event: 'Panel Discussion', size: 'wide' },
            { src: '06-rtl-workshop-lab.jpg', title: 'Participants at work in the lab', event: 'RTL & Testbench Workshop' },
            { src: '07-rtl-workshop-hands-on.jpg', title: 'Hands-on session at the workstations', event: 'RTL & Testbench Workshop' },
            { src: '08-verilog-fpga-workshop.jpg', title: 'Getting Started with Verilog and FPGA', event: 'Verilog & FPGA Workshop' },
            { src: '09-silicon-gallery-entrance.jpg', title: 'Students at the Silicon Gallery entrance', event: 'Silent Silicon Gallery' },
            { src: '10-semiconductor-mission-display.jpg', title: 'I Support India’s Semiconductor Mission', event: 'Campus Display' },
            { src: '11-vlsi-art-wall.jpg', title: 'Let’s make VLSI', event: 'Campus Display' },
        ],
    },
    {
        id: 'day-2',
        label: 'Day 2',
        date: 'Wednesday, March 18, 2026',
        color: '#D8B774',
        title: 'Career talk, pitching and live demos',
        description: 'Day 2 began with an insight session on Embedded Systems vs VLSI. Students then pitched their ideas to industry at Silicon Shark Tank, saw how sand becomes a chip at the Monk9 stall, and presented posters and projects at the Silent Silicon Gallery.',
        events: ['Embedded vs VLSI', 'Silicon Shark Tank', 'Wafer to Chip by Monk9', 'Silent Silicon Gallery'],
        photos: [
            { src: '01-embedded-vs-vlsi-talk.jpg', title: 'Embedded vs VLSI: career choices', event: 'Insight Session', size: 'feature' },
            { src: '02-embedded-vs-vlsi-advice.jpg', title: 'Advice for students starting out', event: 'Insight Session' },
            { src: '03-expert-felicitation.jpg', title: 'Felicitation of the speaker', event: 'Insight Session' },
            { src: '04-silicon-shark-tank.jpg', title: 'At the Silicon Shark Tank venue', event: 'Silicon Shark Tank' },
            { src: '05-shark-tank-felicitation.jpg', title: 'Memento presentation', event: 'Silicon Shark Tank' },
            { src: '06-shark-tank-team.jpg', title: 'Group photo after the pitches', event: 'Silicon Shark Tank' },
            { src: '07-wafer-to-chip-stall.jpg', title: 'Students at the Monk9 stall', event: 'Wafer to Chip by Monk9' },
            { src: '08-silicon-wafer-closeup.jpg', title: 'A silicon wafer up close', event: 'Wafer to Chip by Monk9', size: 'tall' },
            { src: '09-certificate-distribution.jpg', title: 'Certificate presentation', event: 'Recognition' },
            { src: '10-participant-recognition.jpg', title: 'Certificates for participants', event: 'Recognition' },
            { src: '11-silicon-gallery-winners.jpg', title: 'Prize winners at the Silicon Gallery', event: 'Silent Silicon Gallery' },
        ],
    },
    {
        id: 'day-3',
        label: 'Day 3',
        date: 'Thursday, March 19, 2026',
        color: '#A6DFC4',
        title: 'AI in VLSI and the competitions',
        description: 'Day 3 started with a deep-dive session on AI-powered VLSI and the next generation of design verification engineers. The afternoon belonged to The Silicon Jackpot treasure hunt, ending in its FPGA round, Kaun Banega Summit Samrat, alongside the Silicon PlayZone games.',
        events: ['AI-Powered VLSI', 'The Silicon Jackpot', 'Silicon PlayZone'],
        photos: [
            { src: '01-ai-powered-vlsi-talk.jpg', title: 'AI-Powered VLSI: what will change and what will not', event: 'Expert Insight', size: 'feature' },
            { src: '02-expert-felicitation.jpg', title: 'Felicitation of the speaker', event: 'Expert Insight', size: 'tall' },
            { src: '03-silicon-jackpot-clue-hunt.jpg', title: 'Teams solving clues', event: 'Competitions' },
            { src: '04-silicon-jackpot-teams.jpg', title: 'Teams at work on the puzzles', event: 'Competitions', size: 'wide' },
            { src: '05-fpga-buzzer-round.jpg', title: 'Press and play on the FPGA', event: 'Kaun Banega Summit Samrat' },
            { src: '06-kbss-quiz-arena.jpg', title: 'The FPGA round in the VLSI lab', event: 'Kaun Banega Summit Samrat' },
            { src: '07-kbss-host-on-stage.jpg', title: 'The host runs the round', event: 'Kaun Banega Summit Samrat' },
            { src: '08-kbss-live-round.jpg', title: 'A question goes live', event: 'Kaun Banega Summit Samrat' },
            { src: '09-kbss-finalists.jpg', title: 'Participants with the guest', event: 'Kaun Banega Summit Samrat' },
            { src: '10-kbss-final-lineup.jpg', title: 'Participants on stage', event: 'Kaun Banega Summit Samrat', size: 'tall' },
            { src: '11-silicon-jackpot-group-photo.jpg', title: 'Group photo with the organizers', event: 'The Silicon Jackpot', size: 'wide' },
        ],
    },
];

// Flat list of every photo with its full URL
const ALL_PHOTOS = GALLERY_DAYS.flatMap((day) =>
    day.photos.map((photo) => ({
        ...photo,
        url: `/images/gallery/${day.id.replace('-', '')}/${photo.src}`,
        dayLabel: day.label,
        dayDate: day.date,
    }))
);

// Index of each day's first photo within ALL_PHOTOS
const DAY_OFFSETS = GALLERY_DAYS.map((_, i) =>
    GALLERY_DAYS.slice(0, i).reduce((n, d) => n + d.photos.length, 0)
);

const TOTAL_EVENTS = GALLERY_DAYS.reduce((n, d) => n + d.events.length, 0);

// Gallery items per day: the photo, its title under the card, and its event
// shown as the caption when the photo is opened
const DAY_ITEMS = GALLERY_DAYS.map((day, dayIdx) =>
    day.photos.map((photo, photoIdx) => ({
        image: ALL_PHOTOS[DAY_OFFSETS[dayIdx] + photoIdx].url,
        text: photo.title,
        description: photo.event,
        alt: photo.title,
    }))
);

// ── Component ─────────────────────────────────────────────────────────────────

const Gallery = () => {
    const [activeDay, setActiveDay] = useState(GALLERY_DAYS[0].id);

    // Highlight the day whose section is on screen
    useEffect(() => {
        const observer = new IntersectionObserver(
            (entries) => {
                entries.forEach((entry) => {
                    if (entry.isIntersecting) setActiveDay(entry.target.id);
                });
            },
            { rootMargin: '-40% 0px -55% 0px' }
        );
        GALLERY_DAYS.forEach((day) => {
            const el = document.getElementById(day.id);
            if (el) observer.observe(el);
        });
        return () => observer.disconnect();
    }, []);

    const scrollToDay = (id) => {
        const el = document.getElementById(id);
        if (el) scrollToTarget(el, { offset: -150 });
    };

    return (
        <div className="gallery-page">

            {/* ── HERO ── */}
            <section className="gallery-hero">
                <div className="hero-bg">
                    <div className="hero-grid" />
                    <div className="hero-glow hero-glow-1" />
                    <div className="hero-glow hero-glow-2" />
                    <ParticleField count={35} />
                </div>
                <div className="gallery-hero-content">
                    <div className="gallery-hero-badge">
                        <Camera size={16} />
                        <span>March 17–19, 2026</span>
                    </div>
                    <h1>Summit <span className="text-gradient">Gallery</span></h1>
                    <p>Photos from three days of panels, workshops, expert talks, pitching and competitions at Semiconductor Summit 2.0.</p>
                    <div className="gallery-hero-stats">
                        <div><strong>{GALLERY_DAYS.length}</strong><span>Days</span></div>
                        <div><strong>{TOTAL_EVENTS}</strong><span>Events</span></div>
                        <div><strong>{ALL_PHOTOS.length}</strong><span>Moments</span></div>
                    </div>
                </div>
            </section>

            {/* ── DAY SWITCHER ── */}
            <div className="gallery-day-nav">
                <GooeyTabs
                    items={GALLERY_DAYS.map((day) => ({
                        label: <span className="gt-label">{day.label}<small>{day.date.split(', ')[1]}</small></span>,
                    }))}
                    activeIndex={GALLERY_DAYS.findIndex((day) => day.id === activeDay)}
                    onSelect={(i) => scrollToDay(GALLERY_DAYS[i].id)}
                    ariaLabel="Jump to day"
                    size="sm"
                />
            </div>

            <div className="gallery-container">
                {GALLERY_DAYS.map((day, dayIdx) => (
                    <section key={day.id} id={day.id} className="gallery-day" style={{ '--day-color': editionColor(day.color) }}>
                        <header className="gallery-day-header">
                            <div className="gallery-day-meta">
                                <span className="gallery-day-label">{day.label}</span>
                                <span className="gallery-day-date">
                                    <Calendar size={14} />
                                    {day.date}
                                </span>
                            </div>
                            <h2>{day.title}</h2>
                            <p>{day.description}</p>
                            <div className="gallery-day-events">
                                {day.events.map((ev) => (
                                    <span key={ev} className="gallery-event-chip">
                                        <Sparkles size={12} />
                                        {ev}
                                    </span>
                                ))}
                            </div>
                        </header>

                        <div className="gallery-carousel">
                            <CircularGallery
                                items={DAY_ITEMS[dayIdx]}
                                bend={0}
                                wave={0}
                                textColor={editionColor('#F4EFE4')}
                                font="600 26px Outfit"
                                itemAspect={1.3}
                                gap={0.22}
                                borderRadius={0.05}
                                scrollEase={0.08}
                                fadeEdges={0.18}
                                shadow={0.3}
                                autoScroll={0.8}
                                className="gallery-strip"
                            />
                        </div>
                    </section>
                ))}
            </div>

            <Footer />
        </div>
    );
};

export default Gallery;
