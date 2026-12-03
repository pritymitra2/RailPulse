const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const {
  validateRegistrationInput,
  validateLoginInput,
  validatePhone,
  validatePasswordStrength
} = require('../src/utils/validation');
const { createApp } = require('../src/app');

describe('Auth & Login Validation', () => {
  it('rejects invalid email, non-10-digit phone, and weak password on registration', () => {
    const res = validateRegistrationInput({
      name: 'A',
      email: 'not-an-email',
      phone: '12345',
      password: 'weak',
      preferred_location: ''
    });

    assert.equal(res.isValid, false);
    assert.ok(res.errors.name);
    assert.ok(res.errors.email);
    assert.ok(res.errors.phone);
    assert.ok(res.errors.password);
    assert.ok(res.errors.preferred_location);
  });

  it('accepts valid 10-digit phone and strong password', () => {
    assert.equal(validatePhone('9876543210'), null);
    assert.equal(validatePasswordStrength('RailPass@2026'), null);

    const res = validateRegistrationInput({
      name: 'Priya Sen',
      email: 'priya.sen@example.com',
      phone: '9876543210',
      password: 'RailPass@2026',
      preferred_location: 'Kolkata'
    });
    assert.equal(res.isValid, true);
    assert.equal(res.sanitized.email, 'priya.sen@example.com');
  });

  it('validates login input format', () => {
    const bad = validateLoginInput({ email: 'bad', password: '' });
    assert.equal(bad.isValid, false);
    assert.ok(bad.errors.email);
    assert.ok(bad.errors.password);

    const ok = validateLoginInput({ email: 'passenger@railpulse.in', password: 'Passenger@123' });
    assert.equal(ok.isValid, true);
  });

  it('registers, prevents duplicate email, logs in with JWT, and enforces admin role', async () => {
    const { app, db } = createApp({ dbPath: ':memory:', startSimulation: false, seedOnBoot: true });
    const server = app.listen(0);
    const baseUrl = `http://127.0.0.1:${server.address().port}`;

    try {
      // Duplicate seeded email rejected
      const dupRes = await fetch(`${baseUrl}/api/auth/register`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: 'Duplicate User',
          email: 'passenger@railpulse.in',
          phone: '9123456789',
          password: 'UserPass@123',
          preferred_location: 'Delhi'
        })
      });
      assert.equal(dupRes.status, 409);

      // Login as passenger succeeds and returns JWT
      const loginRes = await fetch(`${baseUrl}/api/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: 'passenger@railpulse.in',
          password: 'Passenger@123'
        })
      });
      assert.equal(loginRes.status, 200);
      const loginJson = await loginRes.json();
      assert.ok(loginJson.token);
      assert.equal(loginJson.user.role, 'passenger');

      // Passenger cannot access admin route
      const forbiddenRes = await fetch(`${baseUrl}/api/admin/overview`, {
        headers: { Authorization: `Bearer ${loginJson.token}` }
      });
      assert.equal(forbiddenRes.status, 403);
    } finally {
      server.close();
      db.close();
    }
  });
});
