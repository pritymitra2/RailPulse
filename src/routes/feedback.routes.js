const express = require('express');
const { requireAuth } = require('../middleware/auth');

function createFeedbackRouter(db) {
  const router = express.Router();

  router.post('/', requireAuth, (req, res) => {
    const rating = Number(req.body && req.body.rating);
    const comment = typeof req.body?.comment === 'string' ? req.body.comment.trim() : '';
    const trainId = req.body && req.body.trainId ? Number(req.body.trainId) : null;

    if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
      return res.status(400).json({ error: 'Rating must be an integer between 1 and 5.' });
    }
    if (comment.length < 4) {
      return res.status(400).json({ error: 'Please enter a helpful comment (at least 4 characters).' });
    }

    if (trainId) {
      const train = db.prepare('SELECT id FROM Trains WHERE id = ?').get(trainId);
      if (!train) {
        return res.status(404).json({ error: 'Selected train not found.' });
      }
    }

    const result = db.prepare(`
      INSERT INTO Feedback (user_id, train_id, rating, comment)
      VALUES (?, ?, ?, ?)
    `).run(req.user.id, trainId, rating, comment);

    const created = db.prepare(`
      SELECT f.*, t.train_number, t.train_name
      FROM Feedback f
      LEFT JOIN Trains t ON t.id = f.train_id
      WHERE f.id = ?
    `).get(result.lastInsertRowid);

    return res.status(201).json({
      message: 'Thank you for your feedback!',
      feedback: created
    });
  });

  router.get('/my', requireAuth, (req, res) => {
    const items = db.prepare(`
      SELECT f.*, t.train_number, t.train_name
      FROM Feedback f
      LEFT JOIN Trains t ON t.id = f.train_id
      WHERE f.user_id = ?
      ORDER BY f.created_at DESC, f.id DESC
    `).all(req.user.id);

    res.json({ feedback: items });
  });

  return router;
}

module.exports = { createFeedbackRouter };
