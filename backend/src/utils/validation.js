/**
 * Input validation helpers for authentication, trains, stations, and feedback.
 */

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
const PHONE_REGEX = /^\d{10}$/;

function validateEmail(email) {
  if (typeof email !== 'string') return 'Email is required.';
  const trimmed = email.trim().toLowerCase();
  if (!EMAIL_REGEX.test(trimmed)) {
    return 'Please enter a valid email address.';
  }
  return null;
}

function validatePhone(phone) {
  if (typeof phone !== 'string' && typeof phone !== 'number') {
    return 'Phone number is required.';
  }
  const normalized = String(phone).replace(/[\s-]/g, '');
  if (!PHONE_REGEX.test(normalized)) {
    return 'Phone number must be exactly 10 digits.';
  }
  return null;
}

function validatePasswordStrength(password) {
  if (typeof password !== 'string' || password.length < 8) {
    return 'Password must be at least 8 characters long.';
  }
  if (!/[A-Z]/.test(password)) {
    return 'Password must include at least one uppercase letter.';
  }
  if (!/[a-z]/.test(password)) {
    return 'Password must include at least one lowercase letter.';
  }
  if (!/[0-9]/.test(password)) {
    return 'Password must include at least one digit.';
  }
  if (!/[^A-Za-z0-9]/.test(password)) {
    return 'Password must include at least one special character (e.g. @, #, !, $).';
  }
  return null;
}

function validateRegistrationInput(payload = {}) {
  const errors = {};
  const name = typeof payload.name === 'string' ? payload.name.trim() : '';
  if (name.length < 2) {
    errors.name = 'Name must be at least 2 characters long.';
  }

  const emailErr = validateEmail(payload.email);
  if (emailErr) errors.email = emailErr;

  const phoneErr = validatePhone(payload.phone);
  if (phoneErr) errors.phone = phoneErr;

  const passwordErr = validatePasswordStrength(payload.password);
  if (passwordErr) errors.password = passwordErr;

  const preferredLocation = typeof payload.preferred_location === 'string'
    ? payload.preferred_location.trim()
    : '';
  if (preferredLocation.length < 2) {
    errors.preferred_location = 'Preferred location is required (at least 2 characters).';
  }

  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    sanitized: {
      name,
      email: typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '',
      phone: String(payload.phone || '').replace(/[\s-]/g, ''),
      password: payload.password || '',
      preferred_location: preferredLocation,
      preferred_language: ['en', 'hi', 'bn'].includes(payload.preferred_language)
        ? payload.preferred_language
        : 'en'
    }
  };
}

function validateLoginInput(payload = {}) {
  const errors = {};
  const emailErr = validateEmail(payload.email);
  if (emailErr) errors.email = emailErr;
  if (typeof payload.password !== 'string' || payload.password.length === 0) {
    errors.password = 'Password is required.';
  }
  return {
    isValid: Object.keys(errors).length === 0,
    errors,
    sanitized: {
      email: typeof payload.email === 'string' ? payload.email.trim().toLowerCase() : '',
      password: payload.password || ''
    }
  };
}

module.exports = {
  validateEmail,
  validatePhone,
  validatePasswordStrength,
  validateRegistrationInput,
  validateLoginInput
};
