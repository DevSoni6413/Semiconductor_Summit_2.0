import { Suspense, lazy, useEffect, useLayoutEffect } from 'react'
import { Routes, Route, useLocation } from 'react-router-dom'
import { AuthProvider } from './context/AuthContext'
import ProtectedRoute from './components/ProtectedRoute'
import ScrollToTop from './components/ScrollToTop'
import ChipCursor from './components/ChipCursor'
import CircuitTraces from './components/CircuitTraces'
import Navbar from './components/Navbar'
import { basePath, editionFromPath, EDITIONS } from './lib/edition'
import { useCircuitRipple } from './hooks/useSemiconductorEffects'

// ── Eagerly loaded (above the fold, needed instantly) ──
import Landing from './pages/Landing'
import Login from './pages/Login'

// ── Lazily loaded (not visited on first load) ──
const Register = lazy(() => import('./pages/Register'))
const Events = lazy(() => import('./pages/Events'))
const Schedule = lazy(() => import('./pages/Schedule'))
const Speakers = lazy(() => import('./pages/Speakers'))
const About = lazy(() => import('./pages/About'))
const Contact = lazy(() => import('./pages/Contact'))
const Committee = lazy(() => import('./pages/Committee'))
const Travel = lazy(() => import('./pages/Travel'))
const Gallery = lazy(() => import('./pages/Gallery'))
const ParticipantDashboard = lazy(() => import('./pages/ParticipantDashboard'))
const CoordinatorDashboard = lazy(() => import('./pages/CoordinatorDashboard'))
const FacultyDashboard = lazy(() => import('./pages/FacultyDashboard'))
const NotFound = lazy(() => import('./pages/NotFound'))
// Local test environment only: one-click sign-in (see TESTING.md)
const TEST_MODE = import.meta.env.VITE_TEST_MODE === 'true'
// Only in the test environment: in the live build TEST_MODE is false, so this page isn't even bundled
const TestLogin = TEST_MODE ? lazy(() => import('./pages/TestLogin')) : null

// ── Semiconductor Summit 3.0 (upcoming edition, under /summit-3) ──
const Landing3 = lazy(() => import('./pages/summit3/Landing3'))
const Speakers3 = lazy(() => import('./pages/summit3/Speakers3'))
const ComingSoon3 = lazy(() => import('./pages/summit3/ComingSoon3'))

// Minimal fallback — no spinner, just calm bottle-green shell so there's no flash
const PageShell = () => (
  <div style={{ minHeight: '100vh', background: 'var(--bg-primary)' }} />
)

// Pages that never showed the site navbar keep their own full-screen layout
const NO_NAVBAR = ['/login', '/register']
const showsNavbar = (pathname) => {
  const page = basePath(pathname)
  return !NO_NAVBAR.includes(page) && !page.startsWith('/dashboard') && !(TEST_MODE && page.startsWith('/__test'))
}

function App() {
  // Enable semiconductor-themed click ripples
  useCircuitRipple();
  const { pathname } = useLocation();

  // Mark the page with its edition before it paints: 2.0 uses its original colours
  useLayoutEffect(() => {
    document.documentElement.dataset.edition = editionFromPath(pathname);
  }, [pathname]);

  // The browser tab names the edition being viewed
  useEffect(() => {
    document.title = EDITIONS[editionFromPath(pathname)].name;
  }, [pathname]);

  return (
    <AuthProvider>
      <ScrollToTop />
      <ChipCursor />
      <CircuitTraces />
      {showsNavbar(pathname) && <Navbar />}
      <Suspense fallback={<PageShell />}>
        <Routes>
          {/* Public Routes */}
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/events" element={<Events />} />
          <Route path="/schedule" element={<Schedule />} />
          <Route path="/speakers" element={<Speakers />} />
          <Route path="/about" element={<About />} />
          <Route path="/contact" element={<Contact />} />
          <Route path="/committee" element={<Committee />} />
          <Route path="/travel" element={<Travel />} />
          <Route path="/gallery" element={<Gallery />} />

          {/* Semiconductor Summit 3.0 */}
          <Route path="/summit-3" element={<Landing3 />} />
          <Route path="/summit-3/about" element={<About edition="3.0" />} />
          <Route path="/summit-3/events" element={<ComingSoon3 kind="events" />} />
          <Route path="/summit-3/schedule" element={<ComingSoon3 kind="schedule" />} />
          <Route path="/summit-3/speakers" element={<Speakers3 />} />
          <Route path="/summit-3/gallery" element={<ComingSoon3 kind="gallery" />} />
          <Route path="/summit-3/travel" element={<Travel edition="3.0" />} />
          <Route path="/summit-3/committee" element={<Committee edition="3.0" />} />
          <Route path="/summit-3/contact" element={<Contact edition="3.0" />} />
          <Route path="/summit-3/login" element={<Login />} />
          <Route path="/summit-3/register" element={<Register />} />

          {/* Protected Routes */}
          <Route
            path="/dashboard/participant"
            element={
              <ProtectedRoute allowedRoles={['participant']}>
                <ParticipantDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/coordinator"
            element={
              <ProtectedRoute allowedRoles={['coordinator']}>
                <CoordinatorDashboard />
              </ProtectedRoute>
            }
          />
          <Route
            path="/dashboard/faculty"
            element={
              <ProtectedRoute allowedRoles={['faculty']}>
                <FacultyDashboard />
              </ProtectedRoute>
            }
          />

          {/* 404 Catch-all */}
          {TEST_MODE && <Route path="/__test/login-as/:who" element={<TestLogin />} />}
          <Route path="*" element={<NotFound />} />
        </Routes>
      </Suspense>
    </AuthProvider>
  )
}

export default App
