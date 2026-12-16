import React from 'react'
import { Link } from 'react-router-dom'
import {
    Cpu, Calendar, MapPin, Users, Zap, Award,
    ArrowRight, Sparkles, CircuitBoard, ChevronRight,
    Target, BookOpen, Mic2, Trophy, Handshake, Eye, ExternalLink, Images
} from 'lucide-react'
import Footer from '../components/Footer'
import ParticleField from '../components/ParticleField'
import SummitLogo from '../components/SummitLogo'
import useScrollReveal from '../hooks/useScrollReveal'

import './Landing.css'

const Landing = () => {
    useScrollReveal()

    const stats = [
        { value: '3', label: 'Days' },
        { value: '10', label: 'Events' },
        { value: '15+', label: 'Industry Experts' },
        { value: '10+', label: 'Internship Opportunities' }
    ]

    const features = [
        { icon: BookOpen, title: 'Industry-Led Workshops', description: 'Hands-on RTL & Self-Checking Testbench and FPGA sessions under expert guidance.' },
        { icon: Mic2, title: 'Panel Discussions', description: 'Conversations with leaders from the semiconductor ecosystem.' },
        { icon: Trophy, title: 'Technical Competitions', description: 'Silicon Shark Tank, The Silicon Jackpot treasure hunt and Silicon PlayZone.' },
        { icon: Handshake, title: 'Networking', description: 'Time with industry experts, peers and potential employers.' }
    ]

    const whyAttend = [
        { icon: Zap, title: 'Industry Exposure', description: 'A panel discussion and expert sessions with people working in the industry.' },
        { icon: Sparkles, title: 'Practical Learning', description: 'Hands-on workshops on industry-ready RTL, testbenches and FPGA design.' },
        { icon: Target, title: 'Career Clarity', description: 'Guidance on choosing between Embedded Systems and VLSI.' },
        { icon: Users, title: 'Networking', description: 'Meeting peers, mentors and potential employers.' }
    ]

    const venue = {
        name: 'Electronics and Communication Department (A6 Building), CHARUSAT',
        address: 'Department of EC Engineering - CSPIT, Electronics and Communication Department (A6 Building), CHARUSAT, Changa, Gujarat - 388421',
        mapEmbedUrl: 'https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d3682.8!2d72.8168!3d22.5988!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x395e4e7439a2e021%3A0x9f4c4b1dfb8a586a!2sCHARUSAT!5e0!3m2!1sen!2sin!4v1700000000000'
    }

    return (
        <div className="landing-page">

            {/* ── Single fullpage particle canvas — shared by all sections ── */}
            {/* Renders ONE canvas fixed behind everything: 1 RAF loop instead of 7 */}
            <div style={{ position: 'fixed', inset: 0, pointerEvents: 'none', zIndex: 0 }}>
                <ParticleField count={50} />
            </div>

            {/* ====== HERO SECTION ====== */}
            <section id="home" className="hero-section">
                <div className="hero-bg">
                    <div className="hero-grid" />
                    <div className="hero-glow hero-glow-1" />
                    <div className="hero-glow hero-glow-2" />
                    {/* Animated circuit lines */}
                    <div className="hero-circuit-lines">
                        <div className="circuit-line circuit-line-1" />
                        <div className="circuit-line circuit-line-2" />
                        <div className="circuit-line circuit-line-3" />
                    </div>
                </div>

                <div className="container hero-content">
                    <div className="hero-university-logo hero-animate hero-animate-delay-0" style={{ display: 'flex', justifyContent: 'center', marginBottom: '1.5rem', marginTop: '1rem' }}>
                        <img
                            src="/images/Logo/Charusat logo.png"
                            alt="CHARUSAT"
                            style={{ height: '80px', width: 'auto', objectFit: 'contain' }}
                        />
                    </div>

                    <div className="hero-title-wrapper hero-animate hero-animate-delay-1" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', marginTop: '0.5rem' }}>
                        <SummitLogo edition="2.0" variant="hero" as="h1" />
                    </div>

                    <div className="hero-info hero-animate hero-animate-delay-3">
                        <div className="hero-info-item">
                            <Calendar size={20} />
                            <span>March 17-19, 2026</span>
                        </div>
                        <div className="hero-info-divider" />
                        <div className="hero-info-item">
                            <MapPin size={20} />
                            <span>Electronics and Communication Department (A6 Building), CHARUSAT</span>
                        </div>
                    </div>

                    {/* Hero CTA: visible above the fold */}
                    <div className="hero-cta-inline hero-animate hero-animate-delay-4">
                        <Link to="/gallery" className="btn btn-primary btn-lg hero-register-btn">
                            <Images size={20} /> View Gallery
                        </Link>
                        <Link to="/events" className="btn btn-secondary hero-events-btn">
                            <Eye size={18} /> Explore Events
                        </Link>
                    </div>
                </div>

                <div className="hero-floating">
                    <div className="floating-chip floating-chip-1"><Cpu size={32} /></div>
                    <div className="floating-chip floating-chip-2"><CircuitBoard size={28} /></div>
                    <div className="floating-chip floating-chip-3"><Sparkles size={24} /></div>
                </div>
            </section>

            {/* ====== STATS ====== */}
            <section className="landing-stats reveal">
                <div className="section-bg">
                    <div className="section-grid" />
                    <div className="section-glow section-glow-center" />
                </div>
                <div className="landing-stats-row">
                    {stats.map((stat, i) => (
                        <div key={i} className="landing-stat-item">
                            <span className="landing-stat-num text-gradient">{stat.value}</span>
                            <span className="landing-stat-text">{stat.label}</span>
                        </div>
                    ))}
                </div>
            </section>

            {/* ====== SUMMIT RECAP CARD ====== */}
            <section className="registration-cta-section reveal">
                <div className="section-bg">
                    <div className="section-grid" />
                    <div className="section-glow section-glow-left" />
                </div>
                <div className="container">
                    <div className="hero-cta-card" style={{ maxWidth: '900px', margin: '0 auto' }}>
                        <div className="cta-card-inner">
                            <h3>That&apos;s a <span className="text-gradient">Wrap</span></h3>
                            <p>Semiconductor Summit 2.0 took place on March 17-19, 2026 at CHARUSAT. Browse photos from all three days, or log in to your dashboard.</p>

                            <div className="cta-buttons">
                                <Link to="/gallery" className="btn btn-primary cta-events-btn">
                                    <Images size={18} /> View Gallery
                                </Link>
                                <Link to="/login" className="btn btn-secondary cta-events-btn">
                                    Login to Dashboard <ArrowRight size={18} />
                                </Link>
                            </div>
                        </div>
                    </div>
                </div>
            </section>

            {/* ====== FEATURED EVENTS SPOTLIGHT ====== */}
            <section className="featured-events-section reveal">
                <div className="section-bg">
                    <div className="section-grid" />
                    <div className="section-glow section-glow-left" />
                </div>
                <div className="container">
                    <div className="section-header section-header-center">
                        <span className="section-tag">Student Showcases</span>
                        <h2>Featured <span className="text-gradient">Events</span></h2>
                        <p>The two events where students presented their own ideas.</p>
                    </div>

                    <div className="featured-events-grid">

                        {/* ── Silicon Shark Tank ── */}
                        <div className="featured-event-card featured-event-card--shark">
                            <div className="fec-header">
                                <div className="fec-badge">Flagship Event</div>
                                <h3>Silicon Shark Tank</h3>
                                <p className="fec-subtitle">Industry-Driven Idea Pitching</p>
                            </div>

                            <p className="fec-desc">
                                Students pitched electronics and semiconductor ideas to industry experts.
                                Winners received a <strong>free industry internship</strong>.
                            </p>

                            <div className="fec-rounds">
                                <span className="fec-section-label"><BookOpen size={13} /> Rounds</span>
                                <ul>
                                    <li><ChevronRight size={12} />Idea Submission (Screening)</li>
                                    <li><ChevronRight size={12} />Live Pitch to Industry Experts</li>
                                </ul>
                            </div>

                            <div className="fec-actions">
                                <a href="https://docs.google.com/document/d/1Qwy0ZiI6oU-lF8O0KOidfNbjzZkAr67SQLmASJxO2u8/edit?usp=sharing" target="_blank" rel="noopener noreferrer" className="fec-btn-outline">
                                    <ExternalLink size={15} /> Event Details
                                </a>
                            </div>
                        </div>

                        {/* ── Silicon Silent Gallery ── */}
                        <div className="featured-event-card featured-event-card--gallery">
                            <div className="fec-header">
                                <div className="fec-badge fec-badge--gallery">Exhibition</div>
                                <h3>Silicon Ideas Showcase</h3>
                                <p className="fec-subtitle">Silent Feedback Edition</p>
                            </div>

                            <p className="fec-desc">
                                Interdisciplinary ideas connecting each domain with VLSI, presented as posters.
                                Open to <strong>individuals or teams from any department.</strong>
                            </p>

                            <div className="fec-rounds">
                                <span className="fec-section-label"><BookOpen size={13} /> Format</span>
                                <ul>
                                    <li><ChevronRight size={12} />Technical poster presentation</li>
                                    <li><ChevronRight size={12} />Live project demonstration</li>
                                    <li><ChevronRight size={12} />Written feedback from visitors</li>
                                </ul>
                            </div>

                            <div className="fec-actions">
                                <a href="https://docs.google.com/document/d/1l_NDMHc6AmoNzxHls3bzcdWJBXAoI_YXqwAtStZSITM/edit?usp=sharing" target="_blank" rel="noopener noreferrer" className="fec-btn-outline">
                                    <ExternalLink size={15} /> Event Details
                                </a>
                            </div>
                        </div>

                    </div>
                </div>
            </section>

            {/* ====== ABOUT SECTION ====== */}
            <section id="about-summit" className="about-summit-section reveal">
                <div className="section-bg">
                    <div className="section-grid" />
                    <div className="section-glow section-glow-center" />
                </div>
                <div className="container">
                    <div className="section-header section-header-center">
                        <span className="section-tag">About The Summit</span>
                        <h2>Semiconductor <span className="text-gradient">Summit 2.0</span></h2>
                    </div>

                    <div className="about-summit-content">
                        <div className="about-summit-text" style={{ textAlign: 'justify' }}>
                            <p className="about-lead" style={{ textAlign: 'justify' }}>
                                Semiconductor Summit 2.0 brought academia and the semiconductor industry together at CHARUSAT.
                            </p>
                            <p style={{ textAlign: 'justify' }}>
                                Over three days, industry leaders, technical experts, researchers and students explored chip design, manufacturing, verification and emerging semiconductor technologies.
                            </p>
                        </div>

                        <div className="about-features-grid">
                            {features.map((feat, i) => (
                                <div key={i} className="about-feature-card" style={{ animationDelay: `${i * 0.1}s` }}>
                                    <div className="about-feature-icon">
                                        <feat.icon size={22} />
                                    </div>
                                    <div>
                                        <h4>{feat.title}</h4>
                                        <p>{feat.description}</p>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            </section>

            {/* ====== WHY ATTEND ====== */}
            <section id="why-attend" className="vision-section reveal">
                <div className="section-bg">
                    <div className="section-grid" />
                    <div className="section-glow section-glow-right" />
                </div>
                <div className="container">
                    <div className="section-header section-header-center">
                        <span className="section-tag">Highlights</span>
                        <h2>What the Summit <span className="text-gradient">Covered</span></h2>
                        <p>Four things the three days were built around.</p>
                    </div>

                    <div className="vision-grid">
                        {whyAttend.map((item, i) => (
                            <div key={i} className="vision-card">
                                <div className="vision-icon"><item.icon size={24} /></div>
                                <h4>{item.title}</h4>
                                <p>{item.description}</p>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* ====== INDUSTRY PARTNERS ====== */}
            <section className="partners-section reveal">
                <div className="section-bg">
                    <div className="section-grid" />
                    <div className="section-glow section-glow-center" />
                </div>
                <div className="container">
                    <div className="section-header section-header-center">
                        <span className="section-tag">Our Partners</span>
                        <h2>Industry <span className="text-gradient">Partners</span></h2>
                        <p>Companies that took part in Semiconductor Summit 2.0.</p>
                    </div>

                    <div className="partners-grid">
                        <div className="partner-card">
                            <div className="partner-logo">
                                <img src="/images/Logo/companys/IndieSemicLogo.jpg" alt="IndieSemic" />
                            </div>
                            <h3 className="partner-name">IndieSemic</h3>
                        </div>
                        <div className="partner-card">
                            <div className="partner-logo">
                                <img src="/images/Logo/companys/eInfochips-Logo-white.png" alt="eInfochips" />
                            </div>
                            <h3 className="partner-name">eInfochips</h3>
                        </div>
                        <div className="partner-card">
                            <div className="partner-logo">
                                <img src="/images/Logo/companys/Monk-white.png" alt="Monk9" />
                            </div>
                            <h3 className="partner-name">Monk9</h3>
                        </div>
                    </div>
                </div>
            </section>

            {/* ====== LOCATION MAP ====== */}
            <section id="location" className="location-section reveal">
                <div className="section-bg">
                    <div className="section-grid" />
                    <div className="section-glow section-glow-left" />
                </div>
                <div className="container">
                    <div className="section-header section-header-center">
                        <span className="section-tag">Event Venue</span>
                        <h2>The <span className="text-gradient">Venue</span></h2>
                        <p>Where the summit was held.</p>
                    </div>

                    <div className="location-content">
                        <div className="location-info">
                            <div className="location-icon"><MapPin size={28} /></div>
                            <h3>{venue.name}</h3>
                            <p>{venue.address}</p>
                            <a
                                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(venue.address)}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="btn btn-secondary"
                            >
                                Get Directions <ArrowRight size={16} />
                            </a>
                        </div>
                        <div className="location-map">
                            <iframe
                                src={venue.mapEmbedUrl}
                                width="100%"
                                height="350"
                                style={{ border: 0, borderRadius: '12px' }}
                                allowFullScreen=""
                                loading="lazy"
                                referrerPolicy="no-referrer-when-downgrade"
                                title="Event Location"
                            />
                        </div>
                    </div>
                </div>
            </section>

            <Footer />
        </div>
    )
}

export default Landing
