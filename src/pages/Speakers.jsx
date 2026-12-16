import Footer from '../components/Footer';
import ParticleField from '../components/ParticleField';
import {
    Users, Mic, Sparkles, Building2,
    Zap, Target, GraduationCap, Mail, ExternalLink,
    PlayCircle, BookOpen, Award, MapPin, Linkedin
} from 'lucide-react';
import SpeakerCard from '../components/SpeakerCard';
import './Speakers.css';
import { editionColor } from '../lib/edition'

const Speakers = () => {
    return (
        <div className="speakers-page">

            {/* Hero */}
            <section className="speakers-hero">
                <div className="hero-bg">
                    <div className="hero-grid" />
                    <ParticleField count={35} />
                </div>
                <div className="speakers-hero-content">
                    <div className="speakers-hero-badge">
                        <Sparkles size={16} />
                        <span>Speaker Lineup</span>
                    </div>
                    <h1>Meet Our <span className="text-gradient">Speakers</span></h1>
                    <p>The industry leaders, jury members and workshop experts who spoke at Semiconductor Summit 2.0.</p>
                </div>
            </section>

            {/* Speaker Reveal Section */}
            <div style={{ position: 'relative', overflow: 'hidden' }}>
                <div className="hero-bg" style={{ opacity: 0.4 }}>
                    <div className="hero-grid" />
                    <ParticleField count={20} />
                </div>
                <div className="speakers-container">

                    {/* Industry Sharks */}
                    <section className="speaker-reveal-section">
                        <div className="reveal-header">
                            <div className="reveal-icon-wrap" style={{ background: 'rgba(var(--rgb-beige), 0.1)', borderColor: 'rgba(var(--rgb-beige), 0.25)', color: '#D8B774' }}>
                                <Target size={28} />
                            </div>
                            <div>
                                <h2>Industry <span className="text-gradient-amber">Sharks</span></h2>
                                <p className="reveal-subtitle">Silicon Shark Tank Evaluators</p>
                            </div>
                        </div>

                        <div className="reveal-card">
                            <div className="reveal-card-glow" />
                            <div className="reveal-badge">
                                <Award size={16} />
                                <span>Jury</span>
                            </div>
                            <h3>Expert Evaluators for Silicon Shark Tank</h3>
                            <p>The "Sharks" were leaders and entrepreneurs from the semiconductor ecosystem who evaluated the pitches and gave participants feedback.</p>
                            <div className="speaker-profile-grid" style={{ justifyContent: 'center' }}>
                                {[
                                    { name: 'Mr. Marmik Bhatt', role: 'Founder & CEO, Monk9 Tech Private Limited', photo: '/images/panelists/panelist/marmik_bhatt.jpg' },
                                    { name: 'Mr. Nikul Shah', role: 'CEO, IndiSemic', photo: '/images/panelists/panelist/nikul_shah.jpg' }
                                ].map((shark, i) => (
                                    <SpeakerCard key={i} name={shark.name} role={shark.role} photo={shark.photo} />
                                ))}
                            </div>
                        </div>
                    </section>

                    {/* Panel Discussion */}
                    <section className="speaker-reveal-section">
                        <div className="reveal-header">
                            <div className="reveal-icon-wrap" style={{ background: 'rgba(var(--rgb-emerald-2), 0.12)', borderColor: 'rgba(var(--rgb-mint), 0.25)', color: '#6DC49E' }}>
                                <Mic size={28} />
                            </div>
                            <div>
                                <h2>Panel <span className="text-gradient">Discussion</span></h2>
                                <p className="reveal-subtitle">Fabless Semiconductor Innovation: RTL to ASIC / SoC Implementation</p>
                            </div>
                        </div>

                        <div className="reveal-card">
                            <div className="reveal-card-glow" />
                            <div className="reveal-badge" style={{ background: 'rgba(var(--rgb-emerald-2), 0.1)', borderColor: 'rgba(var(--rgb-mint), 0.24)', color: '#A6DFC4' }}>
                                <Users size={16} />
                                <span>Panel Lineup</span>
                            </div>
                            <h3>Panelists from leading fabless startups and MSMEs</h3>
                            <p>Our panelists came from India's semiconductor industry, from chip design startups to established MSMEs.</p>
                            <div className="speaker-profile-grid" style={{ justifyContent: 'center' }}>
                                {[
                                    { name: 'Mr. Sudhir Naik', role: 'Founder & CEO, N Cube Semicon Private Limited; Mid West Head, IESA', photo: '/images/panelists/panelist/sudhir_naik.jpg' },
                                    { name: 'Mr. Sunil Parmar', role: 'Director, Powency', photo: '/images/panelists/panelist/sunil_parmar.jpg' },
                                    { name: 'Mr. Snehal Patel', role: 'Senior Director, Engineering – ASIC, eInfochips', photo: '/images/panelists/panelist/snehal_patel.jpg' },
                                    { name: 'Mr. Nishith Shukla', role: 'Head of Engineering, VeriFast Technologies', photo: '/images/panelists/panelist/nishith_shukla.jpg' },
                                    { name: 'Mr. Mufaddal Saifee', role: 'Technical Director, SiFive', photo: '/images/panelists/panelist/mufaddal_saifee.jpg' },
                                    { name: 'Mr. Marmik Bhatt', role: 'Founder & CEO, Monk9 Tech Private Limited', photo: '/images/panelists/panelist/marmik_bhatt.jpg' }
                                ].map((panelist, i) => (
                                    <SpeakerCard key={i} name={panelist.name} role={panelist.role} photo={panelist.photo} />
                                ))}
                            </div>
                        </div>
                    </section>

                    {/* ─── Expert Insights: Alumni Keynote ──────────────────────────── */}
                    <section className="speaker-reveal-section expert-keynote-section">
                        <div className="reveal-header">
                            <div className="reveal-icon-wrap" style={{ background: 'rgba(var(--rgb-beige), 0.1)', borderColor: 'rgba(var(--rgb-beige), 0.25)', color: '#D8B774' }}>
                                <GraduationCap size={28} />
                            </div>
                            <div>
                                <h2>Expert <span className="text-gradient">Insights</span></h2>
                                <p className="reveal-subtitle">Semiconductors in the AI Era: Alumni Keynote from Silicon Valley</p>
                            </div>
                        </div>

                        <div className="expert-hero-card">
                            <div className="expert-hero-glow" />

                            {/* Badges Row */}
                            <div className="expert-badges-row">
                                <span className="expert-badge expert-badge-alumni"><GraduationCap size={12} /> CHARUSAT Alumni</span>
                                <span className="expert-badge expert-badge-location"><MapPin size={12} /> Silicon Valley, CA</span>
                                <span className="expert-badge expert-badge-session"><BookOpen size={12} /> Day 2 · Expert Insights Session</span>
                            </div>

                            {/* Speaker Profile Layout */}
                            <div className="expert-profile-layout">
                                {/* Photo Column */}
                                <div className="expert-photo-col">
                                    <SpeakerCard photo="/images/panelists/panelist/krunal_patel.jpeg" size="lg" />
                                    <div className="expert-memberships">
                                        {['Forbes Tech Council', 'IEEE Senior Member', 'Sigma Xi', 'SCRS Distinguished'].map(m => (
                                            <span key={m} className="expert-membership-badge">{m}</span>
                                        ))}
                                    </div>
                                </div>

                                {/* Bio Column */}
                                <div className="expert-bio-col">
                                    <h3 className="expert-name">Mr. Krunal Patel</h3>
                                    <p className="expert-title">Technical Program Manager · Applied Materials</p>
                                    <p className="expert-edu">B.E., CHARUSAT University &nbsp;·&nbsp; MS, New York University (NYU)</p>

                                    <p className="expert-bio-text">
                                        Krunal is a Technical Program Manager and engineer based in Silicon Valley, currently working at Applied Materials. He has led complex hardware and systems programs across consumer electronics, semiconductor and electric vehicle industries, which gives him an end-to-end view of how advanced technologies move from concept to large-scale deployment.
                                    </p>
                                    <p className="expert-bio-text">
                                        His work has been featured in <em>ISE Magazine</em> and <em>IntechOpen (UK)</em>, and he has authored papers published with <strong>IEEE</strong> and <strong>Springer</strong>. He is a Distinguished SCRS Member, Full Member of Sigma Xi, Forbes Technology Council Member, and Senior Member of both IISE and IEEE.
                                    </p>

                                    <div className="expert-cta-row">
                                        <a href="https://www.linkedin.com/in/krunalpatel1860" target="_blank" rel="noopener noreferrer" className="expert-btn expert-btn-linkedin">
                                            <Linkedin size={15} /> LinkedIn
                                        </a>
                                        <a href="mailto:krunalpatel1860@gmail.com" className="expert-btn expert-btn-email">
                                            <Mail size={15} /> Get in Touch
                                        </a>
                                    </div>
                                </div>
                            </div>

                            {/* Keynote Resources CTA */}
                            <div className="keynote-outline" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center', padding: '2.25rem 2rem', background: 'rgba(var(--rgb-beige), 0.05)', borderRadius: '16px', marginTop: '1.5rem', border: '1px solid rgba(var(--rgb-beige), 0.2)' }}>
                                <div style={{ background: 'rgba(var(--rgb-beige), 0.1)', padding: '0.9rem', borderRadius: '50%', marginBottom: '1rem', border: '1px solid rgba(var(--rgb-beige), 0.24)' }}>
                                    <PlayCircle size={30} color={editionColor('#D8B774')} />
                                </div>
                                <h4 className="keynote-title" style={{ marginBottom: '0.5rem', fontSize: '1.15rem' }}>
                                    Semiconductors in the AI Era: From Moore's Law Limits to the Full Industry Value Chain
                                </h4>
                                <p style={{ color: 'var(--text-secondary)', marginBottom: '1.5rem', maxWidth: '650px', lineHeight: '1.6', fontSize: '0.9rem' }}>
                                    Access the complete outline document and the explainer video detailing the industry value chain, emerging career opportunities, and how core EC subjects map to real semiconductor jobs.
                                </p>
                                <a 
                                    href="https://drive.google.com/drive/folders/1w8C9ibbm74XdiFM9RsyKug3tr4652aMT" 
                                    target="_blank" 
                                    rel="noopener noreferrer" 
                                    className="expert-btn"
                                    style={{ background: 'var(--surface-cream)', color: 'var(--text-on-cream)', fontSize: '0.92rem', padding: '0.7rem 1.5rem', borderRadius: '10px', boxShadow: '0 2px 10px rgba(2, 12, 8, 0.3)' }}
                                >
                                    <ExternalLink size={18} /> Access Keynote Materials (G-Drive)
                                </a>
                            </div>

                            {/* Footer CTA */}
                            <div className="expert-footer-cta">
                                <p>Want to connect or ask questions after the session?</p>
                                <div className="expert-cta-row">
                                    <a href="mailto:krunalpatel1860@gmail.com" className="expert-btn expert-btn-email">
                                        <Mail size={15} /> krunalpatel1860@gmail.com
                                    </a>
                                    <a href="https://www.linkedin.com/in/krunalpatel1860" target="_blank" rel="noopener noreferrer" className="expert-btn expert-btn-linkedin">
                                        <ExternalLink size={15} /> LinkedIn Profile
                                    </a>
                                </div>
                            </div>
                        </div>
                    </section>

                    {/* Workshop Leaders */}
                    <section className="speaker-reveal-section">
                        <div className="reveal-header">
                            <div className="reveal-icon-wrap" style={{ background: 'rgba(var(--rgb-emerald-2), 0.12)', borderColor: 'rgba(var(--rgb-mint), 0.25)', color: '#6DC49E' }}>
                                <Zap size={28} />
                            </div>
                            <div>
                                <h2>Workshop <span className="text-gradient">Leaders</span></h2>
                                <p className="reveal-subtitle">Hands-on technical sessions by industry practitioners</p>
                            </div>
                        </div>

                        <div className="reveal-card">
                            <div className="reveal-card-glow" />
                            <div className="reveal-badge" style={{ background: 'rgba(var(--rgb-emerald-2), 0.1)', borderColor: 'rgba(var(--rgb-mint), 0.24)', color: '#A6DFC4' }}>
                                <Building2 size={16} />
                                <span>Industry Experts</span>
                            </div>
                            <h3>Expert instructors for RTL &amp; Self-Checking Testbench and Verilog &amp; FPGA workshops</h3>
                            <p>Workshop leaders from industry guided participants through hands-on sessions on industry-ready RTL design, self-checking verification and FPGA implementation.</p>

                            <div className="speaker-profile-grid" style={{ justifyContent: 'center' }}>
                                {[
                                    { name: 'Kaushal Modi', role: 'Associate Director (Design Verification) · eInfochips (An Arrow Company)', photo: '/images/panelists/Kausal_Modi.jpeg' },
                                    { name: 'Ashish Christain', role: 'Senior Design Verification Engineer · eInfochips (An Arrow Company)', photo: '/images/panelists/Ashish_Christain.jpeg' }
                                ].map((instructor, i) => (
                                    <SpeakerCard key={i} name={instructor.name} role={instructor.role} photo={instructor.photo} />
                                ))}
                            </div>
                        </div>
                    </section>
                </div>
            </div>

            <Footer />
        </div>
    );
};

export default Speakers;
