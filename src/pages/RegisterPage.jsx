import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { UserPlus } from 'lucide-react';
import { useAuth } from '../context/AuthContext';

export function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    name: '',
    email: '',
    phone: '',
    password: '',
    preferred_location: ''
  });
  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleChange = (e) => {
    setForm((prev) => ({ ...prev, [e.target.name]: e.target.value }));
    setErrors((prev) => ({ ...prev, [e.target.name]: '' }));
  };

  const validateClient = () => {
    const next = {};
    if (form.name.trim().length < 2) next.name = 'Name must be at least 2 characters.';
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(form.email.trim())) next.email = 'Enter a valid email address.';
    if (!/^\d{10}$/.test(form.phone.replace(/[\s-]/g, ''))) next.phone = 'Enter a valid 10-digit mobile number.';
    if (!/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9]).{8,}$/.test(form.password)) {
      next.password = 'Password must be 8+ chars with uppercase, lowercase, digit, and special character.';
    }
    if (form.preferred_location.trim().length < 2) next.preferred_location = 'Preferred city/station is required.';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError('');
    if (!validateClient()) return;

    setSubmitting(true);
    try {
      await register(form);
      navigate('/dashboard');
    } catch (err) {
      setServerError(err.message);
      if (err.errors) setErrors(err.errors);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div style={{ maxWidth: 520, margin: '1rem auto' }}>
      <div className="card card-elevated">
        <h1 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
          <UserPlus size={24} /> Create Passenger Account
        </h1>
        <p className="muted">Register to save favourite trains, check recent searches, and receive live arrival alerts.</p>

        {serverError && <div className="banner banner-danger">{serverError}</div>}

        <form onSubmit={handleSubmit} noValidate>
          <div className="form-group">
            <label htmlFor="reg-name">Full Name</label>
            <input id="reg-name" name="name" value={form.name} onChange={handleChange} placeholder="e.g. Subhashis Mitra" />
            {errors.name && <span className="field-error">{errors.name}</span>}
          </div>

          <div className="form-group">
            <label htmlFor="reg-email">Email Address</label>
            <input id="reg-email" name="email" type="email" value={form.email} onChange={handleChange} placeholder="name@example.com" />
            {errors.email && <span className="field-error">{errors.email}</span>}
          </div>

          <div className="form-group">
            <label htmlFor="reg-phone">10-Digit Mobile Number</label>
            <input id="reg-phone" name="phone" value={form.phone} onChange={handleChange} placeholder="9876543210" maxLength={12} />
            {errors.phone && <span className="field-error">{errors.phone}</span>}
          </div>

          <div className="form-group">
            <label htmlFor="reg-loc">Preferred City / Station</label>
            <input id="reg-loc" name="preferred_location" value={form.preferred_location} onChange={handleChange} placeholder="e.g. Kolkata, New Delhi, Pune" />
            {errors.preferred_location && <span className="field-error">{errors.preferred_location}</span>}
          </div>

          <div className="form-group">
            <label htmlFor="reg-pass">Password</label>
            <input id="reg-pass" name="password" type="password" value={form.password} onChange={handleChange} placeholder="Min 8 chars, Aa1@" />
            {errors.password && <span className="field-error">{errors.password}</span>}
          </div>

          <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={submitting}>
            {submitting ? 'Creating Account...' : 'Create Account'}
          </button>
        </form>

        <p style={{ marginTop: '1rem', textAlign: 'center' }} className="muted">
          Already registered? <Link to="/login">Sign in here</Link>
        </p>
      </div>
    </div>
  );
}
