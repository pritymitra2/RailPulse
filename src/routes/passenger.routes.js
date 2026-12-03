const express = require('express');
const { requireAuth } = require('../middleware/auth');
const { TrainQueryService } = require('../services/TrainQueryService');
const { NotificationService } = require('../services/notifications/NotificationService');

function createPassengerRouter(db) {
  const router = express.Router();
  const trainQuery = new TrainQueryService(db);
  const notificationService = new NotificationService(db);

  router.use(requireAuth);

  router.get('/dashboard', (req, res) => {
    const favRows = db.prepare(`
      SELECT t.id
      FROM UserFavorites uf
      JOIN Trains t ON t.id = uf.train_id
      WHERE uf.user_id = ? AND t.is_active = 1
      ORDER BY uf.created_at DESC
    `).all(req.user.id);

    const favoriteTrains = favRows
      .map((r) => trainQuery.getTrainSummaryById(r.id))
      .filter(Boolean);

    const recentSearches = db.prepare(`
      SELECT id, query, searched_at
      FROM RecentSearches
      WHERE user_id = ?
      ORDER BY id DESC
      LIMIT 8
    `).all(req.user.id);

    const { items: notifications, unreadCount } = notificationService.listForUser(req.user.id);

    res.json({
      favoriteTrains,
      recentSearches,
      notifications: notifications.slice(0, 6),
      unreadCount
    });
  });

  router.post('/favorites/:trainId', (req, res) => {
    const train = db.prepare('SELECT id FROM Trains WHERE id = ? AND is_active = 1').get(req.params.trainId);
    if (!train) {
      return res.status(404).json({ error: 'Train not found.' });
    }
    db.prepare('INSERT OR IGNORE INTO UserFavorites (user_id, train_id) VALUES (?, ?)').run(req.user.id, train.id);
    return res.status(201).json({ message: 'Train added to favourites.', trainId: train.id });
  });

  router.delete('/favorites/:trainId', (req, res) => {
    db.prepare('DELETE FROM UserFavorites WHERE user_id = ? AND train_id = ?').run(req.user.id, req.params.trainId);
    return res.json({ message: 'Train removed from favourites.' });
  });

  router.post('/recent-searches', (req, res) => {
    const query = typeof req.body.query === 'string' ? req.body.query.trim() : '';
    if (!query) {
      return res.status(400).json({ error: 'Search query cannot be empty.' });
    }
    db.prepare('INSERT INTO RecentSearches (user_id, query) VALUES (?, ?)').run(req.user.id, query);
    return res.status(201).json({ message: 'Saved recent search.' });
  });

  return router;
}

module.exports = { createPassengerRouter };
