import { NavLink, Outlet } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';

export function Layout() {
  const { user, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();

  return (
    <div className="app-shell">
      <header className="topbar">
        <div className="row">
          <NavLink to="/" className="topbar-brand">
            <img src="/logo.png" alt="BlastRadius" className="brand-logo" />
            <span>BlastRadius</span>
          </NavLink>
          <nav className="nav-links" aria-label="Main navigation">
            <NavLink
              to="/"
              end
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            >
              Overview
            </NavLink>
            <NavLink
              to="/services"
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            >
              Services
            </NavLink>
            <NavLink
              to="/deployments"
              className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}
            >
              Deployments
            </NavLink>
          </nav>
        </div>

        <div className="user-pill">
          <button
            type="button"
            className="btn"
            onClick={toggleTheme}
            aria-label="Toggle color theme"
          >
            {theme === 'dark' ? 'Light' : 'Dark'}
          </button>
          <span>{user?.name}</span>
          <span className="badge badge-role">{user?.role}</span>
          <button type="button" className="btn" onClick={logout}>
            Log out
          </button>
        </div>
      </header>

      <main className="container">
        <Outlet />
      </main>
    </div>
  );
}
