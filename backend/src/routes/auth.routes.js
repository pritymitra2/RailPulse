const express = require('express');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const config = require('../config/env');
const { requireAuth } = require('../middleware/auth');
const { validateRegistrationInput, validateLoginInput } = require('../utils/validation');

function createAuthRouter(db) {
  const router = express.Router();

  router.post('/register', (req, res) => {
    const { isValid, errors, sanitized } = validateRegistrationInput(req.body);
    if (!isValid) {
      return res.status(400).json({ error: 'Validation failed.', errors });
    }

    const existing = db.prepare('SELECT id FROM Users WHERE email = ?').get(sanitized.email);
    if (existing) {
      return res.status(409).json({
        error: 'An account with this email already exists.',
        errors: { email: 'This email address is already registered.' }
      });
    }

    const passwordHash = bcrypt.hashSync(sanitized.password, 10);
    const result = db.prepare(`
      INSERT INTO Users (name, email, phone, password_hash, preferred_location, preferred_language, role)
      VALUES (?, ?, ?, ?, ?, ?, 'passenger')
    `).run(
      sanitized.name,
      sanitized.email,
      sanitized.phone,
      passwordHash,
      sanitized.preferred_location,
      sanitized.preferred_language
    );

    const user = db.prepare(
      'SELECT id, name, email, phone, preferred_location, preferred_language, role, created_at FROM Users WHERE id = ?'
    ).get(result.lastInsertRowid);

    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role, name: user.name },
      config.jwtSecret,
      { expiresIn: config.jwtExpiresIn }
    );

    return res.status(201).json({
      message: 'Registration successful.',
      token,
      user
    });
  });

  router.post('/login', (req, res) => {
    const { isValid, errors, sanitized } = validateLoginInput(req.body);
    if (!isValid) {
      return res.status(400).json({ error: 'Validation failed.', errors });
    }

    const userRow = db.prepare('SELECT * FROM Users WHERE email = ?').get(sanitized.email);
    if (!userRow || !bcrypt.compareSync(sanitized.password, userRow.password_hash)) {
      return res.status(401).json({ error: 'Invalid email or password.' });
    }

    const token = jwt.sign(
      { id: userRow.id, email: userRow.email, role: userRow.role, name: userRow.name },
      config.jwtSecret,
      { expiresIn: config.jwtExpiresIn }
    );

    const user = {
      id: userRow.id,
      name: userRow.name,
      email: userRow.email,
      phone: userRow.phone,
      preferred_location: userRow.preferred_location,
      preferred_language: userRow.preferred_language,
      role: userRow.role,
      created_at: userRow.created_at
    };

    return res.json({
      message: 'Login successful.',
      token,
      user
    });
  });

  router.post('/logout', (_req, res) => {
    // JWT is stateless on client; endpoint confirms clean logout audit
    return res.json({ message: 'Logged out securely.' });
  });

  router.get('/me', requireAuth, (req, res) => {
    const user = db.prepare(
      'SELECT id, name, email, phone, preferred_location, preferred_language, role, created_at FROM Users WHERE id = ?'
    ).get(req.user.id);
    if (!user) {
      return res.status(404).json({ error: 'User account not found.' });
    }
    return res.json({ user });
  });

  router.put('/preferences', requireAuth, (req, res) => {
    const preferredLocation = typeof req.body.preferred_location === 'string'
      ? req.body.preferred_location.trim()
      : undefined;
    const preferredLanguage = ['en', 'hi', 'bn'].includes(req.body.preferred_language)
      ? req.body.preferred_language
      : undefined;

    const current = db.prepare('SELECT * FROM Users WHERE id = ?').get(req.user.id);
    if (!current) {
      return res.status(404).json({ error: 'User not found.' });
    }

    db.prepare(`
      UPDATE Users
      SET preferred_location = ?, preferred_language = ?, updated_at = datetime('now')
      WHERE id = ?
    `).run(
      preferredLocation !== undefined ? preferredLocation : current.preferred_location,
      preferredLanguage !== undefined ? preferredLanguage : current.preferred_language,
      req.user.id
    );

    const updated = db.prepare(
      'SELECT id, name, email, phone, preferred_location, preferred_language, role, created_at FROM Users WHERE id = ?'
    ).get(req.user.id);
    return res.json({ message: 'Preferences updated.', user: updated });
  });

  return router;
}

module.exports = { createAuthRouter };
