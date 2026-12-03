const express = require('express');
const { requireAdmin } = require('../middleware/auth');
const { TrainQueryService } = require('../services/TrainQueryService');

function createAdminRouter(db, simulationEngine) {
  const router = express.Router();
  const trainQuery = new TrainQueryService(db);

  router.use(requireAdmin);

  router.get('/overview', (_req, res) => {
    const counts = {
      trains: db.prepare('SELECT COUNT(*) AS cnt FROM Trains').get().cnt,
      stations: db.prepare('SELECT COUNT(*) AS cnt FROM Stations').get().cnt,
      passengers: db.prepare("SELECT COUNT(*) AS cnt FROM Users WHERE role = 'passenger'").get().cnt,
      notifications: db.prepare('SELECT COUNT(*) AS cnt FROM Notifications').get().cnt,
      feedbackCount: db.prepare('SELECT COUNT(*) AS cnt FROM Feedback').get().cnt,
      averageRating: Number((db.prepare('SELECT AVG(rating) AS avg FROM Feedback').get().avg || 0).toFixed(2))
    };

    res.json({
      counts,
      simulation: simulationEngine ? simulationEngine.getStatus() : null
    });
  });

  // --- Stations CRUD ---
  router.post('/stations', (req, res) => {
    const { code, name, city, state, latitude, longitude, zone = 'ER', platforms = 4 } = req.body || {};
    if (!code || !name || !city || !state || latitude === undefined || longitude === undefined) {
      return res.status(400).json({ error: 'code, name, city, state, latitude, and longitude are required.' });
    }
    const cleanCode = String(code).trim().toUpperCase();
    const existing = db.prepare('SELECT id FROM Stations WHERE code = ?').get(cleanCode);
    if (existing) {
      return res.status(409).json({ error: `Station code ${cleanCode} already exists.` });
    }

    const result = db.prepare(`
      INSERT INTO Stations (code, name, city, state, latitude, longitude, zone, platforms)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(cleanCode, String(name).trim(), String(city).trim(), String(state).trim(), Number(latitude), Number(longitude), String(zone).trim(), Number(platforms) || 4);

    const station = db.prepare('SELECT * FROM Stations WHERE id = ?').get(result.lastInsertRowid);
    return res.status(201).json({ message: 'Station created.', station });
  });

  router.put('/stations/:id', (req, res) => {
    const station = db.prepare('SELECT * FROM Stations WHERE id = ?').get(req.params.id);
    if (!station) {
      return res.status(404).json({ error: 'Station not found.' });
    }
    const { code, name, city, state, latitude, longitude, zone, platforms } = req.body || {};
    db.prepare(`
      UPDATE Stations
      SET code = ?, name = ?, city = ?, state = ?, latitude = ?, longitude = ?, zone = ?, platforms = ?
      WHERE id = ?
    `).run(
      code ? String(code).trim().toUpperCase() : station.code,
      name ? String(name).trim() : station.name,
      city ? String(city).trim() : station.city,
      state ? String(state).trim() : station.state,
      latitude !== undefined ? Number(latitude) : station.latitude,
      longitude !== undefined ? Number(longitude) : station.longitude,
      zone ? String(zone).trim() : station.zone,
      platforms !== undefined ? Number(platforms) : station.platforms,
      station.id
    );
    const updated = db.prepare('SELECT * FROM Stations WHERE id = ?').get(station.id);
    return res.json({ message: 'Station updated.', station: updated });
  });

  router.delete('/stations/:id', (req, res) => {
    const usedByTrain = db.prepare(
      'SELECT COUNT(*) AS cnt FROM Trains WHERE source_station_id = ? OR destination_station_id = ?'
    ).get(req.params.id, req.params.id).cnt;
    if (usedByTrain > 0) {
      return res.status(400).json({ error: 'Cannot delete a station assigned as a train source or destination.' });
    }
    const resDel = db.prepare('DELETE FROM Stations WHERE id = ?').run(req.params.id);
    if (resDel.changes === 0) {
      return res.status(404).json({ error: 'Station not found.' });
    }
    return res.json({ message: 'Station deleted.' });
  });

  // --- Trains CRUD ---
  router.get('/trains', (_req, res) => {
    const rows = db.prepare('SELECT id FROM Trains ORDER BY train_number ASC').all();
    const trains = rows.map((r) => trainQuery.getTrainSummaryById(r.id));
    res.json({ trains });
  });

  router.post('/trains', (req, res) => {
    const {
      train_number,
      train_name,
      train_type = 'Express',
      source_station_id,
      destination_station_id,
      average_speed_kmph = 65,
      runs_on = 'Daily',
      stops
    } = req.body || {};

    if (!train_number || !train_name || !source_station_id || !destination_station_id) {
      return res.status(400).json({ error: 'train_number, train_name, source_station_id, and destination_station_id are required.' });
    }
    if (Number(source_station_id) === Number(destination_station_id)) {
      return res.status(400).json({ error: 'Source and destination stations must be different.' });
    }

    const exists = db.prepare('SELECT id FROM Trains WHERE train_number = ?').get(String(train_number).trim());
    if (exists) {
      return res.status(409).json({ error: `Train number ${train_number} already exists.` });
    }

    const src = db.prepare('SELECT * FROM Stations WHERE id = ?').get(Number(source_station_id));
    const dst = db.prepare('SELECT * FROM Stations WHERE id = ?').get(Number(destination_station_id));
    if (!src || !dst) {
      return res.status(404).json({ error: 'Source or destination station not found.' });
    }

    db.exec('BEGIN TRANSACTION;');
    try {
      const insertTrain = db.prepare(`
        INSERT INTO Trains (train_number, train_name, train_type, source_station_id, destination_station_id, average_speed_kmph, runs_on, is_active)
        VALUES (?, ?, ?, ?, ?, ?, ?, 1)
      `).run(
        String(train_number).trim(),
        String(train_name).trim(),
        String(train_type).trim(),
        src.id,
        dst.id,
        Number(average_speed_kmph) || 65,
        String(runs_on).trim()
      );

      const trainId = insertTrain.lastInsertRowid;
      const routeStops = Array.isArray(stops) && stops.length >= 2
        ? stops
        : [
            { station_id: src.id, distance_from_source_km: 0, platform_number: '1', halt_minutes: 0, scheduled_arrival: null, scheduled_departure: '08:00', day_offset: 0 },
            { station_id: dst.id, distance_from_source_km: 350, platform_number: '1', halt_minutes: 0, scheduled_arrival: '14:00', scheduled_departure: null, day_offset: 0 }
          ];

      const insRoute = db.prepare(`
        INSERT INTO Routes (train_id, station_id, stop_order, distance_from_source_km, platform_number, halt_minutes)
        VALUES (?, ?, ?, ?, ?, ?)
      `);
      const insSched = db.prepare(`
        INSERT INTO Schedules (train_id, station_id, stop_order, scheduled_arrival, scheduled_departure, day_offset)
        VALUES (?, ?, ?, ?, ?, ?)
      `);

      routeStops.forEach((st, idx) => {
        const order = idx + 1;
        insRoute.run(trainId, Number(st.station_id), order, Number(st.distance_from_source_km) || 0, st.platform_number || '1', Number(st.halt_minutes) || 0);
        insSched.run(trainId, Number(st.station_id), order, st.scheduled_arrival || null, st.scheduled_departure || null, Number(st.day_offset) || 0);
      });

      const secondStopId = Number(routeStops[1].station_id);
      db.prepare(`
        INSERT INTO TrackingRecords (
          train_id, current_latitude, current_longitude, current_speed_kmph, delay_minutes,
          running_status, current_station_id, previous_station_id, next_station_id,
          distance_covered_km, progress_fraction, data_source, is_valid, last_updated_at
        ) VALUES (?, ?, ?, 0, 0, 'Not Started', ?, NULL, ?, 0, 0, 'SIMULATOR', 1, datetime('now'))
      `).run(trainId, src.latitude, src.longitude, src.id, secondStopId);

      db.exec('COMMIT;');
      const train = trainQuery.getTrainSummaryById(trainId);
      return res.status(201).json({ message: 'Train created.', train });
    } catch (err) {
      db.exec('ROLLBACK;');
      return res.status(400).json({ error: err.message });
    }
  });

  router.put('/trains/:id', (req, res) => {
    const train = db.prepare('SELECT * FROM Trains WHERE id = ?').get(req.params.id);
    if (!train) {
      return res.status(404).json({ error: 'Train not found.' });
    }
    const { train_number, train_name, train_type, source_station_id, destination_station_id, average_speed_kmph, runs_on, is_active } = req.body || {};

    db.prepare(`
      UPDATE Trains
      SET train_number = ?, train_name = ?, train_type = ?, source_station_id = ?, destination_station_id = ?,
          average_speed_kmph = ?, runs_on = ?, is_active = ?
      WHERE id = ?
    `).run(
      train_number ? String(train_number).trim() : train.train_number,
      train_name ? String(train_name).trim() : train.train_name,
      train_type ? String(train_type).trim() : train.train_type,
      source_station_id ? Number(source_station_id) : train.source_station_id,
      destination_station_id ? Number(destination_station_id) : train.destination_station_id,
      average_speed_kmph !== undefined ? Number(average_speed_kmph) : train.average_speed_kmph,
      runs_on ? String(runs_on).trim() : train.runs_on,
      is_active !== undefined ? (is_active ? 1 : 0) : train.is_active,
      train.id
    );

    const updated = trainQuery.getTrainSummaryById(train.id);
    return res.json({ message: 'Train updated.', train: updated });
  });

  router.delete('/trains/:id', (req, res) => {
    const resDel = db.prepare('DELETE FROM Trains WHERE id = ?').run(req.params.id);
    if (resDel.changes === 0) {
      return res.status(404).json({ error: 'Train not found.' });
    }
    return res.json({ message: 'Train deleted.' });
  });

  // Update full route + schedule stops for a train
  router.put('/trains/:id/route-schedule', (req, res) => {
    const train = db.prepare('SELECT * FROM Trains WHERE id = ?').get(req.params.id);
    if (!train) {
      return res.status(404).json({ error: 'Train not found.' });
    }
    const stops = req.body && req.body.stops;
    if (!Array.isArray(stops) || stops.length < 2) {
      return res.status(400).json({ error: 'At least 2 stops (source and destination) are required.' });
    }

    db.exec('BEGIN TRANSACTION;');
    try {
      db.prepare('DELETE FROM Routes WHERE train_id = ?').run(train.id);
      db.prepare('DELETE FROM Schedules WHERE train_id = ?').run(train.id);

      const insRoute = db.prepare(`
        INSERT INTO Routes (train_id, station_id, stop_order, distance_from_source_km, platform_number, halt_minutes)
        VALUES (?, ?, ?, ?, ?, ?)
      `);
      const insSched = db.prepare(`
        INSERT INTO Schedules (train_id, station_id, stop_order, scheduled_arrival, scheduled_departure, day_offset)
        VALUES (?, ?, ?, ?, ?, ?)
      `);

      stops.forEach((st, idx) => {
        const order = idx + 1;
        insRoute.run(train.id, Number(st.station_id), order, Number(st.distance_from_source_km) || 0, st.platform_number || '1', Number(st.halt_minutes) || 0);
        insSched.run(train.id, Number(st.station_id), order, st.scheduled_arrival || null, st.scheduled_departure || null, Number(st.day_offset) || 0);
      });

      // Keep train source & destination aligned with first and last stops
      db.prepare('UPDATE Trains SET source_station_id = ?, destination_station_id = ? WHERE id = ?')
        .run(Number(stops[0].station_id), Number(stops[stops.length - 1].station_id), train.id);

      db.exec('COMMIT;');
      const updatedStops = trainQuery.getTrainStops(train.id);
      return res.json({ message: 'Route and schedule updated.', stops: updatedStops });
    } catch (err) {
      db.exec('ROLLBACK;');
      return res.status(400).json({ error: err.message });
    }
  });

  // Update live status / delay / speed / reset progress
  router.patch('/trains/:id/status', (req, res) => {
    const train = db.prepare('SELECT * FROM Trains WHERE id = ?').get(req.params.id);
    if (!train) {
      return res.status(404).json({ error: 'Train not found.' });
    }
    const { running_status, delay_minutes, current_speed_kmph, progress_fraction } = req.body || {};
    const allowed = ['On Time', 'Delayed', 'Cancelled', 'Not Started', 'Arrived'];
    if (running_status && !allowed.includes(running_status)) {
      return res.status(400).json({ error: 'Invalid running_status.' });
    }

    const current = db.prepare('SELECT * FROM TrackingRecords WHERE train_id = ?').get(train.id);
    const stops = trainQuery.getTrainStops(train.id);
    if (!current || stops.length < 2) {
      return res.status(400).json({ error: 'Train has no valid route or tracking record.' });
    }

    const nextStatus = running_status || current.running_status;
    const nextDelay = delay_minutes !== undefined ? Math.max(0, Number(delay_minutes)) : current.delay_minutes;
    let nextSpeed = current_speed_kmph !== undefined ? Math.max(0, Number(current_speed_kmph)) : current.current_speed_kmph;
    let nextProgress = progress_fraction !== undefined ? Math.max(0, Math.min(1, Number(progress_fraction))) : current.progress_fraction;

    if (nextStatus === 'On Time' || nextStatus === 'Delayed') {
      if (nextSpeed === 0) nextSpeed = train.average_speed_kmph;
      if (nextProgress === 0 || nextProgress >= 1) nextProgress = 0.05;
    } else if (nextStatus === 'Cancelled' || nextStatus === 'Not Started') {
      nextSpeed = 0;
      nextProgress = 0;
    } else if (nextStatus === 'Arrived') {
      nextSpeed = 0;
      nextProgress = 1;
    }

    const totalKm = stops[stops.length - 1].distance_from_source_km || 1;
    const coveredKm = Number((totalKm * nextProgress).toFixed(2));
    let prevStop = stops[0];
    let nextStop = stops[stops.length - 1];
    for (let i = 0; i < stops.length - 1; i++) {
      if (coveredKm >= stops[i].distance_from_source_km && coveredKm <= stops[i + 1].distance_from_source_km) {
        prevStop = stops[i];
        nextStop = stops[i + 1];
        break;
      }
    }
    const segLen = Math.max(1, nextStop.distance_from_source_km - prevStop.distance_from_source_km);
    const segFrac = Math.max(0, Math.min(1, (coveredKm - prevStop.distance_from_source_km) / segLen));
    const lat = Number((prevStop.latitude + (nextStop.latitude - prevStop.latitude) * segFrac).toFixed(5));
    const lng = Number((prevStop.longitude + (nextStop.longitude - prevStop.longitude) * segFrac).toFixed(5));

    db.prepare(`
      UPDATE TrackingRecords
      SET running_status = ?, delay_minutes = ?, current_speed_kmph = ?,
          progress_fraction = ?, distance_covered_km = ?,
          current_latitude = ?, current_longitude = ?,
          previous_station_id = ?, next_station_id = ?,
          current_station_id = ?, last_updated_at = datetime('now')
      WHERE train_id = ?
    `).run(
      nextStatus,
      nextDelay,
      nextSpeed,
      nextProgress,
      coveredKm,
      lat,
      lng,
      nextProgress === 0 ? null : prevStop.station_id,
      nextProgress >= 1 ? null : nextStop.station_id,
      nextProgress === 0 ? stops[0].station_id : (nextProgress >= 1 ? stops[stops.length - 1].station_id : null),
      train.id
    );

    if (simulationEngine && simulationEngine.notifications) {
      simulationEngine.notifications.evaluateForTrain(train.id);
    }

    return res.json({
      message: 'Train running status updated.',
      train: trainQuery.getTrainSummaryById(train.id)
    });
  });

  // --- Feedback Review ---
  router.get('/feedback', (_req, res) => {
    const items = db.prepare(`
      SELECT f.*, u.name AS user_name, u.email AS user_email, t.train_number, t.train_name
      FROM Feedback f
      JOIN Users u ON u.id = f.user_id
      LEFT JOIN Trains t ON t.id = f.train_id
      ORDER BY f.created_at DESC, f.id DESC
    `).all();

    const stats = db.prepare(`
      SELECT
        COUNT(*) AS total,
        ROUND(COALESCE(AVG(rating), 0), 2) AS average_rating,
        SUM(CASE WHEN rating = 5 THEN 1 ELSE 0 END) AS stars_5,
        SUM(CASE WHEN rating = 4 THEN 1 ELSE 0 END) AS stars_4,
        SUM(CASE WHEN rating = 3 THEN 1 ELSE 0 END) AS stars_3,
        SUM(CASE WHEN rating = 2 THEN 1 ELSE 0 END) AS stars_2,
        SUM(CASE WHEN rating = 1 THEN 1 ELSE 0 END) AS stars_1
      FROM Feedback
    `).get();

    res.json({ feedback: items, stats });
  });

  // --- Simulation & Data Source Controls ---
  router.post('/simulation/tick', async (_req, res) => {
    if (!simulationEngine) {
      return res.status(500).json({ error: 'Simulation engine not attached.' });
    }
    const result = await simulationEngine.tickAll();
    return res.json({ message: 'Simulation tick executed.', result, status: simulationEngine.getStatus() });
  });

  router.post('/simulation/toggle', (req, res) => {
    if (!simulationEngine) {
      return res.status(500).json({ error: 'Simulation engine not attached.' });
    }
    const { available, running, errorMessage } = req.body || {};
    if (available !== undefined) {
      simulationEngine.setAdapterAvailability(Boolean(available), errorMessage);
    } else if (running !== undefined) {
      if (running) simulationEngine.start();
      else simulationEngine.stop();
    }
    return res.json({ status: simulationEngine.getStatus() });
  });

  return router;
}

module.exports = { createAdminRouter };
