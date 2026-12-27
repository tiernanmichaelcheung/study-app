import { HashRouter, NavLink } from 'react-router-dom';
import { BookOpen, House, Library, Settings, WifiOff } from 'lucide-react';
import { useEffect, useState } from 'react';
import { ThemeRoot } from '@/platform/theme/Theme';
import { UpdateNotice } from '@/platform/updates/UpdateNotice';
import { AppRoutes } from './router';
export default function App() {
  const [online, setOnline] = useState(navigator.onLine);
  useEffect(() => {
    const change = () => setOnline(navigator.onLine);
    window.addEventListener('online', change);
    window.addEventListener('offline', change);
    return () => {
      window.removeEventListener('online', change);
      window.removeEventListener('offline', change);
    };
  }, []);
  return (
    <ThemeRoot>
      <HashRouter>
        <div className="shell">
          <aside className="sidebar">
            <NavLink to="/" className="brand">
              <span className="logo">
                <BookOpen size={22} />
              </span>{' '}
              Study
            </NavLink>
            <nav aria-label="Main navigation">
              <NavLink to="/" end>
                <House size={21} /> Home
              </NavLink>
              <NavLink to="/library">
                <Library size={21} /> Library
              </NavLink>
              <NavLink to="/settings">
                <Settings size={21} /> Settings
              </NavLink>
            </nav>
            <div className="sidebar-bottom">
              <span className="status-dot" /> Local-first practice
            </div>
          </aside>
          <main className="main">
            <div className="main-inner stack">
              {!online && (
                <div className="offline-label">
                  <WifiOff size={15} /> Offline
                </div>
              )}
              <UpdateNotice />
              <AppRoutes />
            </div>
          </main>
        </div>
      </HashRouter>
    </ThemeRoot>
  );
}
