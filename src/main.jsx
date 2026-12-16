import { StrictMode, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App.jsx'
import PageLoader from './components/PageLoader.jsx'
import './index.css'
import './styles/edition-2.css'
import './styles/semiconductor-theme.css'

// Show the intro loader once per browser session, not on every refresh
const shouldShowLoader = () => {
  try {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return false;
    if (sessionStorage.getItem('ss-intro-seen')) return false;
    sessionStorage.setItem('ss-intro-seen', '1');
  } catch {
    // Storage can be blocked; fall through and show the loader
  }
  return true;
};

function Root() {
  const [isLoading, setIsLoading] = useState(shouldShowLoader);

  return (
    <StrictMode>
      {isLoading && <PageLoader onLoadComplete={() => setIsLoading(false)} />}
      <BrowserRouter>
        <App />
      </BrowserRouter>
    </StrictMode>
  );
}

createRoot(document.getElementById('root')).render(<Root />)
