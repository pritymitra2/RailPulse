const bcrypt = require('bcryptjs');
const { getDb } = require('./database');
const { STATIONS, TRAINS } = require('./seedData');

/**
 * Compute interpolated lat/lng and station pointers for a given progress fraction [0..1]
 */
function computeInitialTrackingState(stops, stationMap, initial) {
  const totalKm = stops[stops.length - 1].km || 1;
  const progress = Math.max(0, Math.min(1, initial.progress));
  const coveredKm = Number((totalKm * progress).toFixed(2));

  if (initial.status === 'Not Started' || initial.status === 'Cancelled' || progress === 0) {
    const first = stationMap[stops[0].code];
    const second = stationMap[stops[1]?.code || stops[0].code];
    return {
      lat: first.latitude,
      lng: first.longitude,
      currentStationId: first.id,
      previousStationId: null,
      nextStationId: second.id,
      coveredKm: 0,
      progress: 0
    };
  }

  if (initial.status === 'Arrived' || progress >= 1) {
    const last = stationMap[stops[stops.length - 1].code];
    const prev = stationMap[stops[stops.length - 2]?.code || stops[stops.length - 1].code];
    return {
      lat: last.latitude,
      lng: last.longitude,
      currentStationId: last.id,
      previousStationId: prev.id,
      nextStationId: null,
      coveredKm: totalKm,
      progress: 1
    };
  }

  let prevStop = stops[0];
  let nextStop = stops[stops.length - 1];
  for (let i = 0; i < stops.length - 1; i++) {
    if (coveredKm >= stops[i].km && coveredKm <= stops[i + 1].km) {
      prevStop = stops[i];
      nextStop = stops[i + 1];
      break;
    }
  }

  const prevStation = stationMap[prevStop.code];
  const nextStation = stationMap[nextStop.code];
  const segLen = Math.max(1, nextStop.km - prevStop.km);
  const segFrac = Math.max(0, Math.min(1, (coveredKm - prevStop.km) / segLen));

  const lat = Number((prevStation.latitude + (nextStation.latitude - prevStation.latitude) * segFrac).toFixed(5));
  const lng = Number((prevStation.longitude + (nextStation.longitude - prevStation.longitude) * segFrac).toFixed(5));

  return {
    lat,
    lng,
    currentStationId: segFrac < 0.15 ? prevStation.id : null,
    previousStationId: prevStation.id,
    nextStationId: nextStation.id,
    coveredKm,
    progress
  };
}

/**
 * Seed the database idempotently (inserts sample data if tables are empty, or if force=true).
 */
function seedDatabase(db = getDb(), { force = false } = {}) {
  const existingTrains = db.prepare('SELECT COUNT(*) AS cnt FROM Trains').get().cnt;
  const existingUsers = db.prepare('SELECT COUNT(*) AS cnt FROM Users').get().cnt;

  if (!force && existingTrains > 0 && existingUsers > 0) {
    return { seeded: false, stations: db.prepare('SELECT COUNT(*) AS cnt FROM Stations').get().cnt, trains: existingTrains };
  }

  db.exec('BEGIN TRANSACTION;');
  try {
    if (force) {
      db.exec(`
        DELETE FROM RecentSearches;
        DELETE FROM UserFavorites;
        DELETE FROM Feedback;
        DELETE FROM Notifications;
        DELETE FROM TrackingRecords;
        DELETE FROM Schedules;
        DELETE FROM Routes;
        DELETE FROM Trains;
        DELETE FROM Stations;
        DELETE FROM Users;
      `);
    }

    // 1. Seed Users (Admin & Sample Passenger)
    const insertUser = db.prepare(`
      INSERT OR IGNORE INTO Users (name, email, phone, password_hash, preferred_location, preferred_language, role)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `);

    const adminHash = bcrypt.hashSync('Admin@123', 10);
    const passengerHash = bcrypt.hashSync('Passenger@123', 10);

    insertUser.run('Railway Operations Admin', 'admin@railpulse.in', '9876543210', adminHash, 'New Delhi', 'en', 'admin');
    insertUser.run('Aarav Chatterjee', 'passenger@railpulse.in', '9830012345', passengerHash, 'Kolkata', 'en', 'passenger');
    insertUser.run('Meera Nair', 'meera@railpulse.in', '9845098765', passengerHash, 'Bengaluru', 'en', 'passenger');

    // 2. Seed Stations
    const insertStation = db.prepare(`
      INSERT OR IGNORE INTO Stations (code, name, city, state, latitude, longitude, zone, platforms)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `);
    for (const s of STATIONS) {
      insertStation.run(s.code, s.name, s.city, s.state, s.latitude, s.longitude, s.zone, s.platforms);
    }

    const stationRows = db.prepare('SELECT * FROM Stations').all();
    const stationMap = {};
    for (const row of stationRows) {
      stationMap[row.code] = row;
    }

    // 3. Seed Trains, Routes, Schedules, TrackingRecords
    const insertTrain = db.prepare(`
      INSERT OR IGNORE INTO Trains (train_number, train_name, train_type, source_station_id, destination_station_id, average_speed_kmph, runs_on, is_active)
      VALUES (?, ?, ?, ?, ?, ?, ?, 1)
    `);
    const insertRoute = db.prepare(`
      INSERT OR IGNORE INTO Routes (train_id, station_id, stop_order, distance_from_source_km, platform_number, halt_minutes)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    const insertSchedule = db.prepare(`
      INSERT OR IGNORE INTO Schedules (train_id, station_id, stop_order, scheduled_arrival, scheduled_departure, day_offset)
      VALUES (?, ?, ?, ?, ?, ?)
    `);
    const insertTracking = db.prepare(`
      INSERT OR REPLACE INTO TrackingRecords (
        train_id, current_latitude, current_longitude, current_speed_kmph, delay_minutes,
        running_status, current_station_id, previous_station_id, next_station_id,
        distance_covered_km, progress_fraction, data_source, is_valid, last_updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'SIMULATOR', 1, datetime('now'))
    `);

    for (const t of TRAINS) {
      const src = stationMap[t.stops[0].code];
      const dst = stationMap[t.stops[t.stops.length - 1].code];
      insertTrain.run(t.train_number, t.train_name, t.train_type, src.id, dst.id, t.average_speed_kmph, t.runs_on);

      const trainRow = db.prepare('SELECT id FROM Trains WHERE train_number = ?').get(t.train_number);
      const trainId = trainRow.id;

      t.stops.forEach((stop, idx) => {
        const st = stationMap[stop.code];
        const stopOrder = idx + 1;
        insertRoute.run(trainId, st.id, stopOrder, stop.km, stop.platform || '1', stop.halt || 0);
        insertSchedule.run(trainId, st.id, stopOrder, stop.arr, stop.dep, stop.day || 0);
      });

      const trackState = computeInitialTrackingState(t.stops, stationMap, t.initial);
      insertTracking.run(
        trainId,
        trackState.lat,
        trackState.lng,
        t.initial.speed,
        t.initial.delay,
        t.initial.status,
        trackState.currentStationId,
        trackState.previousStationId,
        trackState.nextStationId,
        trackState.coveredKm,
        trackState.progress
      );
    }

    // 4. Seed sample passenger favorites, recent searches, notifications, and feedback
    const passenger = db.prepare("SELECT id FROM Users WHERE email = 'passenger@railpulse.in'").get();
    const rajdhani = db.prepare("SELECT id FROM Trains WHERE train_number = '12301'").get();
    const vandeBharat = db.prepare("SELECT id FROM Trains WHERE train_number = '22301'").get();
    const kanpur = stationMap['CNB'];
    const prayagraj = stationMap['PRYJ'];

    if (passenger && rajdhani && vandeBharat) {
      db.prepare('INSERT OR IGNORE INTO UserFavorites (user_id, train_id) VALUES (?, ?)').run(passenger.id, rajdhani.id);
      db.prepare('INSERT OR IGNORE INTO UserFavorites (user_id, train_id) VALUES (?, ?)').run(passenger.id, vandeBharat.id);

      db.prepare('INSERT INTO RecentSearches (user_id, query) VALUES (?, ?)').run(passenger.id, '12301');
      db.prepare('INSERT INTO RecentSearches (user_id, query) VALUES (?, ?)').run(passenger.id, 'Howrah to New Delhi');

      db.prepare(`
        INSERT INTO Notifications (
          user_id, train_id, station_id, alert_type, threshold_minutes, title, message,
          delivery_status, is_subscription, is_triggered, is_read, triggered_at
        ) VALUES (?, ?, ?, 'train_delayed', 10, ?, ?, 'Sent', 1, 1, 0, datetime('now'))
      `).run(
        passenger.id,
        rajdhani.id,
        prayagraj.id,
        'Delay Alert: 12301 Howrah - New Delhi Rajdhani Express',
        'Train 12301 is currently running 14 mins behind schedule near Gaya/DDU corridor.'
      );

      db.prepare(`
        INSERT INTO Notifications (
          user_id, train_id, station_id, alert_type, threshold_minutes, title, message,
          delivery_status, is_subscription, is_triggered, is_read
        ) VALUES (?, ?, ?, 'approaching_station', 10, ?, ?, 'Pending', 1, 0, 0)
      `).run(
        passenger.id,
        rajdhani.id,
        kanpur.id,
        'Approaching Alert: 12301 at Kanpur Central',
        'Monitoring train 12301. You will be alerted when it approaches Kanpur Central (CNB).'
      );

      db.prepare('INSERT INTO Feedback (user_id, train_id, rating, comment) VALUES (?, ?, ?, ?)').run(
        passenger.id,
        rajdhani.id,
        5,
        'Very clear ETA breakdown and easy to read on my phone. Helped me reach Kanpur station right on time!'
      );
      db.prepare('INSERT INTO Feedback (user_id, train_id, rating, comment) VALUES (?, ?, ?, ?)').run(
        passenger.id,
        vandeBharat.id,
        4,
        'Live map updates smoothly and the delay status is easy to understand.'
      );
    }

    db.exec('COMMIT;');
  } catch (err) {
    db.exec('ROLLBACK;');
    throw err;
  }

  return {
    seeded: true,
    stations: db.prepare('SELECT COUNT(*) AS cnt FROM Stations').get().cnt,
    trains: db.prepare('SELECT COUNT(*) AS cnt FROM Trains').get().cnt
  };
}

if (require.main === module) {
  const force = process.argv.includes('--force');
  const result = seedDatabase(getDb(), { force });
  console.log('Seed complete:', result);
}

module.exports = { seedDatabase };
