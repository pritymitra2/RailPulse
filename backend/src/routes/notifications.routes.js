const express = require('express');
const { requireAuth } = require('../middleware/auth');
const { NotificationService } = require('../services/notifications/NotificationService');

function createNotificationsRouter(db) {
  const router = express.Router();
  const service = new NotificationService(db);

  router.use(requireAuth);

  router.get('/', (req, res) => {
    const result = service.listForUser(req.user.id);
    res.json(result);
  });

  router.post('/subscribe', (req, res) => {
    const { trainId, stationId, alertType, thresholdMinutes } = req.body || {};
    if (!trainId || !alertType) {
      return res.status(400).json({ error: 'trainId and alertType are required.' });
    }
    if (['approaching_station', 'reached_station'].includes(alertType) && !stationId) {
      return res.status(400).json({ error: 'Please select a station for station arrival/approaching alerts.' });
    }

    try {
      const notification = service.createSubscription({
        userId: req.user.id,
        trainId: Number(trainId),
        stationId: stationId ? Number(stationId) : null,
        alertType,
        thresholdMinutes: Number(thresholdMinutes) || 10
      });

      return res.status(201).json({
        message: 'Alert subscription created successfully.',
        notification
      });
    } catch (err) {
      return res.status(400).json({ error: err.message });
    }
  });

  router.patch('/read-all', (req, res) => {
    const updated = service.markAllRead(req.user.id);
    res.json({ message: 'All notifications marked as read.', updated });
  });

  router.patch('/:id/read', (req, res) => {
    const ok = service.markRead(req.user.id, Number(req.params.id));
    if (!ok) {
      return res.status(404).json({ error: 'Notification not found.' });
    }
    return res.json({ message: 'Notification marked as read.' });
  });

  router.delete('/:id', (req, res) => {
    const ok = service.deleteNotification(req.user.id, Number(req.params.id));
    if (!ok) {
      return res.status(404).json({ error: 'Notification not found.' });
    }
    return res.json({ message: 'Alert removed.' });
  });

  return router;
}

module.exports = { createNotificationsRouter };
