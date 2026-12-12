import { useState } from 'react';
import { Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useTheme } from '../context/ThemeContext.jsx';

export function LoginPage() {
  const { user, login, register } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (user) {
    return <Navigate to="/" replace />;
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    try {
      if (mode === 'login') {
        await login({ email, password });
      } else {
        await register({ name, email, password });
      }
    } catch (err) {
      const detailText = err.details?.map((d) => d.message).join(', ');
      setError(detailText ? `${err.message}: ${detailText}` : err.message);
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="auth-wrapper">
      <div className="card auth-card stack">
        <div>
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <div className="row" style={{ gap: '0.5rem' }}>
              <img src="/logo.png" alt="BlastRadius" className="brand-logo" />
              <h1 className="page-title">BlastRadius</h1>
            </div>
            <button
              type="button"
              className="btn"
              onClick={toggleTheme}
              aria-label="Toggle color theme"
            >
              {theme === 'dark' ? 'Light' : 'Dark'}
            </button>
          </div>
          <p className="muted" style={{ margin: '0.3rem 0 0', fontSize: '0.92rem' }}>
            {mode === 'login'
              ? 'Sign in to inspect service impact and manage deployment gates.'
              : 'Create a developer account.'}
          </p>
        </div>

        {error && (
          <div className="alert alert-error" role="alert">
            {error}
          </div>
        )}

        <form className="stack" onSubmit={handleSubmit}>
          {mode === 'register' && (
            <div className="field">
              <label htmlFor="auth-name">Name</label>
              <input
                id="auth-name"
                className="input"
                type="text"
                required
                minLength={2}
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Rishit Kapoor"
              />
            </div>
          )}

          <div className="field">
            <label htmlFor="auth-email">Email</label>
            <input
              id="auth-email"
              className="input"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="dev@blastradius.dev"
            />
          </div>

          <div className="field">
            <label htmlFor="auth-password">Password</label>
            <input
              id="auth-password"
              className="input"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="••••••"
            />
          </div>

          <button type="submit" className="btn btn-primary" disabled={submitting}>
            {submitting
              ? 'Please wait...'
              : mode === 'login'
                ? 'Sign In'
                : 'Create Account'}
          </button>
        </form>

        <button
          type="button"
          className="btn"
          onClick={() => {
            setMode(mode === 'login' ? 'register' : 'login');
            setError('');
          }}
        >
          {mode === 'login'
            ? 'Need an account? Register'
            : 'Already have an account? Sign In'}
        </button>

        {mode === 'login' && (
          <div className="alert alert-info" style={{ fontSize: '0.82rem' }}>
            <strong>Demo accounts</strong> (password: <code>password123</code>)
            <div>Developer: <code>dev@blastradius.dev</code></div>
            <div>Approver: <code>approver@blastradius.dev</code></div>
          </div>
        )}
      </div>
    </div>
  );
}
