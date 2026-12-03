import React from 'react';
import { NavLink, useNavigate } from 'react-router-dom';
import {
  Train,
  Bell,
  Clock,
  MessageSquare,
  ShieldCheck,
  User,
  LogOut,
  LayoutDashboard,
  Type
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { LANGUAGES, getStrings } from '../utils/i18n';

export function Navbar() {
  const { user, unreadCount, logout, language, setLanguage, largeText, setLargeText } = useAuth();
  const navigate = useNavigate();
  const t = getStrings(language);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  return (
    <header className="navbar">
      <div className="navbar-inner">
        <NavLink to="/" className="brand">
          <Train size={26} />
          <div>
            <span>{t.brand}</span>
            <span className="brand-sub">{t.tagline}</span>
          </div>
        </NavLink>

        <nav className="nav-links" aria-label="Main navigation">
          <NavLink to="/search" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            Search Trains
          </NavLink>
          <NavLink to="/eta" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
            <Clock size={16} /> Station ETA
          </NavLink>
          {user && (
            <>
              <NavLink to="/dashboard" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                <LayoutDashboard size={16} /> Dashboard
              </NavLink>
              <NavLink to="/notifications" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                <Bell size={16} /> Alerts
                {unreadCount > 0 && <span className="badge-count">{unreadCount}</span>}
              </NavLink>
              <NavLink to="/feedback" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
                <MessageSquare size={16} /> Feedback
              </NavLink>
            </>
          )}
          {user && user.role === 'admin' && (
            <NavLink to="/admin" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}>
              <ShieldCheck size={16} /> Admin
            </NavLink>
          )}
        </nav>

        <div className="nav-controls">
          <button
            type="button"
            className="btn btn-ghost-light"
            onClick={() => setLargeText(!largeText)}
            title="Toggle larger senior-friendly font size"
            aria-pressed={largeText}
          >
            <Type size={15} /> {largeText ? 'Standard Font' : 'Large Font'}
          </button>

          <select
            aria-label="Select language"
            value={language}
            onChange={(e) => setLanguage(e.target.value)}
            style={{
              width: 'auto',
              minHeight: '36px',
              padding: '0.2rem 0.5rem',
              fontSize: '0.84rem',
              background: '#ffffff',
              color: '#1f2937',
              borderColor: '#94a3b8'
            }}
          >
            {LANGUAGES.map((l) => (
              <option key={l.code} value={l.code} style={{ color: '#0f172a' }}>
                {l.label}
              </option>
            ))}
          </select>

          {user ? (
            <div className="flex-row">
              <span className="pill pill-info" style={{ background: '#ffffff', color: '#1f2937' }}>
                <User size={14} /> {user.name.split(' ')[0]} ({user.role})
              </span>
              <button type="button" className="btn btn-ghost-light" onClick={handleLogout}>
                <LogOut size={15} /> Logout
              </button>
            </div>
          ) : (
            <div className="flex-row">
              <NavLink to="/login" className="btn btn-ghost-light">
                Login
              </NavLink>
              <NavLink to="/register" className="btn btn-accent btn-sm">
                Register
              </NavLink>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
