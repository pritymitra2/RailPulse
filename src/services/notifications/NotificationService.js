/**
 * Notification & Alert Service:
 * - Creates user alert subscriptions linked to train & station
 * - Evaluates live tracking updates against pending subscriptions
 * - Records delivery status ('Pending', 'Sent', 'Failed')
 */

class NotificationService {
  constructor(db) {
    this.db = db;
  }

  createSubscription({ userId, trainId, stationId = null, alertType, thresholdMinutes = 10 }) {
    const train = this.db.prepare('SELECT id, train_number, train_name FROM Trains WHERE id = ?').get(trainId);
    if (!train) {
      throw new Error('Selected train does not exist.');
    }

    let station = null;
    if (stationId) {
      station = this.db.prepare('SELECT id, code, name FROM Stations WHERE id = ?').get(stationId);
      if (!station) {
        throw new Error('Selected station does not exist.');
      }
    }

    const allowedTypes = ['train_delayed', 'approaching_station', 'reached_station', 'platform_change', 'cancellation'];
    if (!allowedTypes.includes(alertType)) {
      throw new Error('Invalid alert type.');
    }

    const stationLabel = station ? `${station.name} (${station.code})` : 'any station on route';
    const titleMap = {
      train_delayed: `Delay Alert: ${train.train_number} ${train.train_name}`,
      approaching_station: `Approaching Alert: ${train.train_number} near ${stationLabel}`,
      reached_station: `Arrival Alert: ${train.train_number} at ${stationLabel}`,
      platform_change: `Platform Alert (Beta): ${train.train_number} at ${stationLabel}`,
      cancellation: `Cancellation Alert (Beta): ${train.train_number}`
    };

    const messageMap = {
      train_delayed: `Subscribed to delay alerts (>= ${thresholdMinutes} min) for ${train.train_number} ${train.train_name}.`,
      approaching_station: `You will be alerted when ${train.train_number} approaches ${stationLabel}.`,
      reached_station: `You will be alerted when ${train.train_number} reaches ${stationLabel}.`,
      platform_change: `Platform change alert registered (beta) for ${train.train_number} at ${stationLabel}.`,
      cancellation: `Cancellation alert registered (beta) for ${train.train_number}.`
    };

    const result = this.db.prepare(`
      INSERT INTO Notifications (
        user_id, train_id, station_id, alert_type, threshold_minutes,
        title, message, delivery_status, is_subscription, is_triggered, is_read
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 'Pending', 1, 0, 0)
    `).run(
      userId,
      train.id,
      station ? station.id : null,
      alertType,
      Number(thresholdMinutes) || 10,
      titleMap[alertType],
      messageMap[alertType]
    );

    const created = this.getById(result.lastInsertRowid);

    // Immediately evaluate once in case the condition already holds
    this.evaluateForTrain(train.id);
    return this.getById(created.id);
  }

  getById(id) {
    return this.db.prepare(`
      SELECT n.*, t.train_number, t.train_name, s.code AS station_code, s.name AS station_name
      FROM Notifications n
      JOIN Trains t ON t.id = n.train_id
      LEFT JOIN Stations s ON s.id = n.station_id
      WHERE n.id = ?
    `).get(id);
  }

  listForUser(userId) {
    const items = this.db.prepare(`
      SELECT n.*, t.train_number, t.train_name, s.code AS station_code, s.name AS station_name
      FROM Notifications n
      JOIN Trains t ON t.id = n.train_id
      LEFT JOIN Stations s ON s.id = n.station_id
      WHERE n.user_id = ?
      ORDER BY COALESCE(n.triggered_at, n.created_at) DESC, n.id DESC
    `).all(userId);

    const unreadCount = items.filter((i) => !i.is_read).length;
    return { items, unreadCount };
  }

  markRead(userId, notificationId) {
    const res = this.db.prepare('UPDATE Notifications SET is_read = 1 WHERE id = ? AND user_id = ?').run(notificationId, userId);
    return res.changes > 0;
  }

  markAllRead(userId) {
    const res = this.db.prepare('UPDATE Notifications SET is_read = 1 WHERE user_id = ? AND is_read = 0').run(userId);
    return res.changes;
  }

  deleteNotification(userId, notificationId) {
    const res = this.db.prepare('DELETE FROM Notifications WHERE id = ? AND user_id = ?').run(notificationId, userId);
    return res.changes > 0;
  }

  /**
   * Evaluate pending subscriptions for a specific train after a tracking update.
   */
  evaluateForTrain(trainId) {
    const tracking = this.db.prepare('SELECT * FROM TrackingRecords WHERE train_id = ?').get(trainId);
    if (!tracking || tracking.is_valid === 0) return 0;

    const train = this.db.prepare('SELECT * FROM Trains WHERE id = ?').get(trainId);
    if (!train) return 0;

    const pending = this.db.prepare(`
      SELECT n.*, s.code AS station_code, s.name AS station_name, r.distance_from_source_km AS station_km
      FROM Notifications n
      LEFT JOIN Stations s ON s.id = n.station_id
      LEFT JOIN Routes r ON r.train_id = n.train_id AND r.station_id = n.station_id
      WHERE n.train_id = ? AND n.is_triggered = 0 AND n.delivery_status = 'Pending'
    `).all(trainId);

    let triggeredCount = 0;

    for (const sub of pending) {
      let shouldTrigger = false;
      let newMessage = sub.message;

      if (sub.alert_type === 'train_delayed') {
        if (tracking.delay_minutes >= (sub.threshold_minutes || 10) || tracking.running_status === 'Delayed') {
          shouldTrigger = true;
          newMessage = `Train ${train.train_number} (${train.train_name}) is delayed by ${tracking.delay_minutes} mins (status: ${tracking.running_status}).`;
        }
      } else if (sub.alert_type === 'approaching_station' && sub.station_id) {
        const distRemaining = sub.station_km !== null && sub.station_km !== undefined
          ? Number(sub.station_km) - Number(tracking.distance_covered_km || 0)
          : null;
        const isNext = Number(tracking.next_station_id) === Number(sub.station_id);
        if ((isNext && distRemaining !== null && distRemaining <= 45) || (distRemaining !== null && distRemaining > 0 && distRemaining <= 25)) {
          shouldTrigger = true;
          newMessage = `Train ${train.train_number} is approaching ${sub.station_name} (${sub.station_code}) — approx ${Math.max(1, Math.round(distRemaining))} km away.`;
        }
      } else if (sub.alert_type === 'reached_station' && sub.station_id) {
        const reached =
          Number(tracking.current_station_id) === Number(sub.station_id) ||
          Number(tracking.previous_station_id) === Number(sub.station_id) ||
          (sub.station_km !== null && sub.station_km !== undefined && Number(tracking.distance_covered_km) >= Number(sub.station_km) && tracking.running_status !== 'Not Started');
        if (reached) {
          shouldTrigger = true;
          newMessage = `Train ${train.train_number} has reached/passed ${sub.station_name} (${sub.station_code}).`;
        }
      } else if (sub.alert_type === 'cancellation' && tracking.running_status === 'Cancelled') {
        shouldTrigger = true;
        newMessage = `Alert: Train ${train.train_number} (${train.train_name}) has been marked Cancelled.`;
      }

      if (shouldTrigger) {
        // Simulate in-app delivery status ('Sent', or 'Failed' if user has missing contact - rare guard)
        const deliveryStatus = 'Sent';
        this.db.prepare(`
          UPDATE Notifications
          SET message = ?, delivery_status = ?, is_triggered = 1, is_read = 0, triggered_at = datetime('now')
          WHERE id = ?
        `).run(newMessage, deliveryStatus, sub.id);
        triggeredCount++;
      }
    }

    return triggeredCount;
  }
}

module.exports = { NotificationService };
