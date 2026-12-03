import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { LogIn } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    if (!email.trim() || !password) {
      setError('Please enter both your email address and password.');
      return;
    }

    setSubmitting(true);
    try {
      const user = await login(email.trim(), password);
      navigate(user.role === 'admin' ? '/admin' : '/dashboard');
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const fillDemo = (demoEmail, demoPass) => {
    setEmail(demoEmail);
    setPassword(demoPass);
    setError('');
  };

  return (
    <div style={{ maxWidth: 480, margin: '1.25rem auto' }}>
      <div className="card card-elevated">
        <h1 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
          <LogIn size={24} /> Sign In to RailPulse
        </h1>
        <p className="muted">Access your saved trains, station alerts, or administrator controls.</p>

        {error && <div className="banner banner-danger">{error}</div>}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label htmlFor="login-email">Email Address</label>
            <input
              id="login-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
            />
          </div>

          <div className="form-group">
            <label htmlFor="login-password">Password</label>
            <input
              id="login-password"
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter password"
            />
          </div>

          <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={submitting}>
            {submitting ? 'Signing In...' : 'Sign In'}
          </button>
        </form>

        <div style={{ marginTop: '1.25rem', padding: '0.85rem', background: 'var(--surface-alt)', borderRadius: 10, border: '1px solid var(--border)' }}>
          <div style={{ fontWeight: 700, fontSize: '0.86rem', marginBottom: '0.5rem' }}>Demo Accounts (Click to Fill)</div>
          <div className="flex-row">
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => fillDemo('passenger@railpulse.in', 'Passenger@123')}
            >
              Passenger Demo
            </button>
            <button
              type="button"
              className="btn btn-secondary btn-sm"
              onClick={() => fillDemo('admin@railpulse.in', 'Admin@123')}
            >
              Admin Demo
            </button>
          </div>
        </div>

        <p style={{ marginTop: '1rem', textAlign: 'center' }} className="muted">
          New passenger? <Link to="/register">Create an account</Link>
        </p>
      </div>
    </div>
  );
}
