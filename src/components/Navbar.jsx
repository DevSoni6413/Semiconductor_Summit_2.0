import { useState, useEffect, useRef, useCallback } from 'react'
import { Link } from 'react-router-dom'
import {
    Menu, Home, Info, Sparkles, CalendarClock, Mic, Images, Plane, Users, Mail, LogIn,
} from 'lucide-react'
import './Navbar.css'
import SummitLogo from './SummitLogo'
import EditionToggle from './EditionToggle'
import CircleMenu from './CircleMenu'
import GooeyNav from './reactbits/GooeyNav'
import { gooeyThemeFor } from './gooeyTheme'
import { useEdition } from '../lib/edition'

const NAV_LINKS = [
    { name: 'Home', short: 'Home', path: '/', icon: Home },
    { name: 'About', short: 'About', path: '/about', icon: Info },
    { name: 'Events', short: 'Events', path: '/events', icon: Sparkles },
    { name: 'Schedule', short: 'Schedule', path: '/schedule', icon: CalendarClock },
    { name: 'Speakers', short: 'Speakers', path: '/speakers', icon: Mic },
    { name: 'Gallery', short: 'Gallery', path: '/gallery', icon: Images },
    { name: 'Travel & Stay', short: 'Travel & Stay', path: '/travel', icon: Plane },
    { name: 'Organizing Committee', short: 'Committee', path: '/committee', icon: Users },
    { name: 'Contact', short: 'Contact', path: '/contact', icon: Mail },
]

// How long the circle menu takes to fold away before it is removed
const MENU_CLOSE_MS = 520

/**
 * Site navbar, rendered once for the whole app (see App.jsx) so it stays put
 * while pages change: the gooey pill can travel between links and the edition
 * toggle can slide. Phones and tablets open the circle menu instead.
 * Everything follows the edition in the URL.
 */
const Navbar = () => {
    const [isScrolled, setIsScrolled] = useState(false)
    // Circle menu: 'closed' | 'opening' | 'open' | 'closing'
    const [menuPhase, setMenuPhase] = useState('closed')
    const phaseRef = useRef('closed')
    const closeTimer = useRef(0)
    const triggerRef = useRef(null)
    const edition = useEdition()

    useEffect(() => {
        let rafId = null
        const handleScroll = () => {
            if (rafId) return
            rafId = requestAnimationFrame(() => {
                setIsScrolled(window.scrollY > 50)
                rafId = null
            })
        }
        handleScroll()
        window.addEventListener('scroll', handleScroll, { passive: true })
        return () => {
            window.removeEventListener('scroll', handleScroll)
            if (rafId) cancelAnimationFrame(rafId)
        }
    }, [])

    // Keep the page still while the menu is up
    const menuVisible = menuPhase !== 'closed'
    useEffect(() => {
        if (!menuVisible) return
        document.body.style.overflow = 'hidden'
        return () => { document.body.style.overflow = '' }
    }, [menuVisible])

    useEffect(() => () => clearTimeout(closeTimer.current), [])

    const setPhase = useCallback((phase) => {
        phaseRef.current = phase
        setMenuPhase(phase)
    }, [])

    const openMenu = () => {
        clearTimeout(closeTimer.current)
        setPhase('opening')
        // Mount with the items at the centre, then let them spring out
        requestAnimationFrame(() => requestAnimationFrame(() => {
            if (phaseRef.current === 'opening') setPhase('open')
        }))
    }

    const closeMenu = useCallback(() => {
        if (phaseRef.current === 'closed' || phaseRef.current === 'closing') return
        setPhase('closing')
        clearTimeout(closeTimer.current)
        closeTimer.current = setTimeout(() => {
            setPhase('closed')
            triggerRef.current?.focus({ preventScroll: true })
        }, MENU_CLOSE_MS + 200)
    }, [setPhase])

    const activeIndex = NAV_LINKS.findIndex((link) => link.path === edition.page)
    const gooeyItems = NAV_LINKS.map((link) => ({ label: link.short, to: edition.to(link.path) }))
    const menuItems = [
        ...NAV_LINKS.map((link) => ({
            label: link.short,
            icon: <link.icon size={20} />,
            to: edition.to(link.path),
            active: edition.page === link.path,
        })),
        { label: 'Login', icon: <LogIn size={20} />, to: edition.to('/login'), active: edition.page === '/login' },
    ]

    return (
        <nav className={`navbar ${isScrolled ? 'navbar-scrolled' : ''}`}>
            <div className="navbar-container">
                <div className="navbar-brand">
                    <Link to={edition.to('/')} className="navbar-logo" style={{ textDecoration: 'none' }} onClick={closeMenu}>
                        <SummitLogo edition={edition.id} variant="navbar" className="navbar-logo-img" />
                    </Link>
                    <EditionToggle onSwitch={closeMenu} />
                </div>

                {/* Desktop: gooey pill navigation */}
                <div className="navbar-gooey">
                    <GooeyNav
                        items={gooeyItems}
                        activeIndex={activeIndex}
                        size="sm"
                        ariaLabel="Main"
                        style={gooeyThemeFor(edition.id).style}
                        {...gooeyThemeFor(edition.id).props}
                    />
                </div>

                {/* Desktop: login button (phones and tablets get it in the circle menu) */}
                <div className="navbar-links">
                    <Link to={edition.to('/login')} className="btn btn-primary btn-sm nav-login-btn">
                        Login
                    </Link>
                </div>

                {/* Phones and tablets: opens the circle menu */}
                <button
                    ref={triggerRef}
                    type="button"
                    className="mobile-menu-btn"
                    onClick={openMenu}
                    aria-label="Open menu"
                    aria-haspopup="dialog"
                    aria-expanded={menuVisible}
                >
                    <Menu size={24} />
                </button>
            </div>

            {menuVisible && (
                <CircleMenu
                    phase={menuPhase}
                    items={menuItems}
                    onClose={closeMenu}
                    onNavigate={closeMenu}
                    closeMs={MENU_CLOSE_MS}
                />
            )}
        </nav>
    )
}

export default Navbar
