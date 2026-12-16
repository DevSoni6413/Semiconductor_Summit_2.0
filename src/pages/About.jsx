import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { Target, ArrowRight, Image, ExternalLink } from 'lucide-react';
import Footer from '../components/Footer';
import ParticleField from '../components/ParticleField';
import './About.css';

const About = ({ edition = '2.0' }) => {
    const is3 = edition === '3.0';
    const [selectedImage, setSelectedImage] = useState(null); // { image, title } of the open photo

    // Lock page scroll and allow Escape to close while the photo is open
    useEffect(() => {
        if (!selectedImage) return;
        const onKey = (e) => { if (e.key === 'Escape') setSelectedImage(null); };
        document.addEventListener('keydown', onKey);
        document.body.style.overflow = 'hidden';
        return () => {
            document.removeEventListener('keydown', onKey);
            document.body.style.overflow = '';
        };
    }, [selectedImage]);

    const previousEventImages = [
        // Day 1 images (0.jpeg - 9.jpeg) - All 10 images
        { id: 1, title: 'Summit Day 1 - Session 1', image: '/images/Glimps/0.jpeg' },
        { id: 2, title: 'Summit Day 1 - Session 2', image: '/images/Glimps/1.jpeg' },
        { id: 3, title: 'Summit Day 1 - Session 3', image: '/images/Glimps/2.jpeg' },
        { id: 4, title: 'Summit Day 1 - Session 4', image: '/images/Glimps/3.jpeg' },
        { id: 5, title: 'Summit Day 1 - Session 5', image: '/images/Glimps/4.jpeg' },
        { id: 6, title: 'Summit Day 1 - Session 6', image: '/images/Glimps/5.jpeg' },
        { id: 7, title: 'Summit Day 1 - Session 7', image: '/images/Glimps/6.jpeg' },
        { id: 8, title: 'Summit Day 1 - Session 8', image: '/images/Glimps/7.jpeg' },
        { id: 9, title: 'Summit Day 1 - Session 9', image: '/images/Glimps/8.jpeg' },
        { id: 10, title: 'Summit Day 1 - Session 10', image: '/images/Glimps/9.jpeg' },
        // Day 2 images - 4 images
        { id: 11, title: 'Summit Day 2 - Highlights 2', image: '/images/Glimps/summit day 2 _2.jpg' },
        { id: 12, title: 'Summit Day 2 - Highlights 3', image: '/images/Glimps/summit day 2 _3.jpg' },
        { id: 13, title: 'Summit Day 2 - Highlights 4', image: '/images/Glimps/summit day 2 _4.jpg' },
        { id: 14, title: 'Summit Day 2 - Highlights 5', image: '/images/Glimps/summit day 2 _5.jpg' }
    ];

    return (
        <div className="about-page" style={{ position: 'relative', overflow: 'hidden' }}>
            <div className="hero-bg">
                <div className="hero-grid" />
                <div className="hero-glow hero-glow-1" />
                <div className="hero-glow hero-glow-2" />
                <ParticleField count={40} />
            </div>

            <div className="about-container" style={{ position: 'relative', zIndex: 1 }}>
                <header className="about-hero">
                    <h1>About the <span className="text-gradient">Summit</span></h1>
                    <p className="about-hero-subtitle">
                        {is3
                            ? 'Semiconductor Summit 3.0 will be hosted by the V. T. Patel Department of Electronics & Communication Engineering, CSPIT, CHARUSAT on March 18-20, 2027.'
                            : 'Semiconductor Summit 2.0 was hosted by the V. T. Patel Department of Electronics & Communication Engineering, CSPIT, CHARUSAT on March 17-19, 2026.'}
                    </p>
                </header>

                {/* About CHARUSAT Section */}
                <section className="about-charusat-section">
                    <div className="premium-content-block">
                        <h2>About <span className="text-gradient">CHARUSAT</span></h2>
                        <p className="premium-text">
                            Charotar University of Science and Technology (CHARUSAT) focuses on academic excellence, research and close collaboration with industry.
                        </p>
                        <p className="premium-text">
                            CHARUSAT offers undergraduate, postgraduate and doctoral programs in engineering, technology, applied sciences and management. The university works with national and international research institutions, industry partners and startups on emerging technologies such as semiconductors, VLSI, AI, IoT and sustainable engineering.
                        </p>
                        <a href="https://www.charusat.ac.in" target="_blank" rel="noopener noreferrer" className="styled-link">
                            Explore CHARUSAT <ExternalLink size={16} />
                        </a>
                    </div>

                    <div className="premium-content-block">
                        <h2>About <span className="text-gradient">Institute</span></h2>
                        <p className="premium-text">
                            Chandubhai S. Patel Institute of Technology (CSPIT) is the flagship engineering institute of CHARUSAT, known for an industry-aligned curriculum and an emphasis on practical learning. It prepares students for advanced engineering fields including electronics, computing and semiconductor technologies.
                        </p>
                        <p className="premium-text">
                            CSPIT offers B.Tech, M.Tech and Ph.D. programs across engineering disciplines, with modern laboratories, innovation centers and industry collaboration hubs. Students are encouraged to take part in research publications, patent filings and technical competitions.
                        </p>
                        <a href="https://cspit.charusat.ac.in" target="_blank" rel="noopener noreferrer" className="styled-link">
                            Visit CSPIT <ExternalLink size={16} />
                        </a>
                    </div>

                    <div className="premium-content-block">
                        <h2>About <span className="text-gradient">V. T. Patel Department of Electronics & Communication Engineering</span></h2>
                        <p className="premium-text">
                            The V. T. Patel Department of Electronics & Communication Engineering at CSPIT works in semiconductor technology, VLSI design, embedded systems and communication systems. Through research, modern laboratories and industry engagement, the department prepares students to solve real engineering problems in the semiconductor field.
                        </p>
                    </div>
                </section>

                {/* Vision */}
                <section className="mission-section">
                    <div className="section-icon">
                        <Target size={40} />
                    </div>
                    <h2>Our Vision</h2>
                    <p>To empower the next generation of semiconductor engineers by integrating academic excellence with industry exposure and innovation-led learning.</p>
                </section>

                {/* ====== GLIMPSES SECTION (2.0 only: 3.0 has no photos yet) ====== */}
                {!is3 && (
                <section className="glimpse-section">
                    <h2>Glimpse of <span className="text-gradient">Summit 1.0</span></h2>
                    <p className="glimpse-subtitle">Relive the moments from our previous summit.</p>

                    <div className="glimpse-grid">
                        {previousEventImages.map((item) => (
                            <button
                                type="button"
                                key={item.id}
                                className="about-glimpse-card"
                                onClick={() => setSelectedImage(item)}
                                aria-label={`Open photo: ${item.title}`}
                            >
                                <div className="about-glimpse-image">
                                    <img src={item.image} alt={item.title} loading="lazy" />
                                    <div className="about-glimpse-overlay"><Image size={24} /></div>
                                </div>
                            </button>
                        ))}
                    </div>
                </section>
                )}

                {/* Who It Is For */}
                <section className="audience-section">
                    <h2>{is3 ? 'Who It Is For' : 'Who It Was For'}</h2>
                    <div className="audience-grid">
                        <div className="audience-card">
                            <h3>Engineering Students</h3>
                            <p>Students from Electronics, Computer Science, and related fields interested in semiconductor technology</p>
                        </div>
                        <div className="audience-card">
                            <h3>Aspiring Engineers</h3>
                            <p>Those looking to build a career in VLSI design, chip architecture, or embedded systems</p>
                        </div>
                        <div className="audience-card">
                            <h3>Tech Enthusiasts</h3>
                            <p>Anyone interested in semiconductor technologies and industry trends</p>
                        </div>
                    </div>
                </section>

                {/* Stats Section (2.0 only) */}
                {!is3 && (
                <section className="stats-section">
                    <div className="stat-item">
                        <h3>15+</h3>
                        <p>Industry Experts</p>
                    </div>
                    <div className="stat-item">
                        <h3>10</h3>
                        <p>Events</p>
                    </div>
                    <div className="stat-item">
                        <h3>3</h3>
                        <p>Days</p>
                    </div>
                    <div className="stat-item">
                        <h3>10+</h3>
                        <p>Internship Opportunities</p>
                    </div>
                </section>
                )}

                {/* Hosted By / Supported By */}
                <section className="about-hosted-section">
                    <div className="hosted-group">
                        <h3 className="hosted-label">Hosted By</h3>
                        <div className="hosted-cards">
                            <div className="hosted-card">
                                <div className="hosted-logo-box">
                                    <img
                                        src={is3 ? '/images/logos/vtpatel-ec-logo.png' : '/images/logos/vtpatel-logo.jpg'}
                                        alt="V. T. Patel Dept. of EC Engineering"
                                        className="hosted-logo-img"
                                        onError={e => { e.currentTarget.style.display = 'none'; e.currentTarget.nextSibling.style.display = 'flex'; }}
                                    />
                                    <div className="hosted-logo-fallback">EC</div>
                                </div>
                                <p>V. T. Patel Department of Electronics &amp; Communication Engineering</p>
                            </div>
                        </div>
                    </div>

                    <div className="hosted-divider" />

                    <div className="hosted-group">
                        <h3 className="hosted-label">Supported By</h3>
                        <div className="hosted-cards">
                            <div className="hosted-card">
                                <div className="hosted-logo-box">
                                    <img
                                        src="/images/logos/cass-logo.png"
                                        alt="IEEE CASS Student Branch Chapter"
                                        className="hosted-logo-img"
                                        onError={e => { e.currentTarget.style.display = 'none'; e.currentTarget.nextSibling.style.display = 'flex'; }}
                                    />
                                    <div className="hosted-logo-fallback">IEEE</div>
                                </div>
                                <p>IEEE CASS Student Branch Chapter, CHARUSAT</p>
                            </div>
                            <div className="hosted-card">
                                <div className="hosted-logo-box">
                                    <img
                                        src={is3 ? '/images/logos/chipxplorer-logo.png' : '/images/logos/chipxplorer-logo-2026.png'}
                                        alt="ChipXplorer VLSI Club"
                                        className="hosted-logo-img"
                                        onError={e => { e.currentTarget.style.display = 'none'; e.currentTarget.nextSibling.style.display = 'flex'; }}
                                    />
                                    <div className="hosted-logo-fallback">CX</div>
                                </div>
                                <p>ChipXplorer VLSI Club</p>
                            </div>
                        </div>
                    </div>
                </section>

                {/* Call to Action */}
                {is3 ? (
                    <section className="about-cta">
                        <h2>Details Coming Soon</h2>
                        <p>Events, speakers and the schedule for March 18-20, 2027 will be announced here.</p>
                        <Link to="/summit-3/contact" className="btn btn-primary btn-large">
                            Contact Us <ArrowRight size={18} />
                        </Link>
                    </section>
                ) : (
                    <section className="about-cta">
                        <h2>See Summit 2.0 in Photos</h2>
                        <p>Moments from all three days, March 17-19, 2026.</p>
                        <Link to="/gallery" className="btn btn-primary btn-large">
                            View Gallery <ArrowRight size={18} />
                        </Link>
                    </section>
                )}
            </div>

            {/* Lightbox Modal */}
            {selectedImage && (
                <div className="lightbox-overlay" onClick={() => setSelectedImage(null)}>
                    <div className="lightbox-content" role="dialog" aria-modal="true" aria-label={selectedImage.title} onClick={(e) => e.stopPropagation()}>
                        <button type="button" className="lightbox-close" onClick={() => setSelectedImage(null)} aria-label="Close">×</button>
                        <img src={selectedImage.image} alt={selectedImage.title} />
                    </div>
                </div>
            )}

            <Footer />
        </div>
    );
};

export default About;
