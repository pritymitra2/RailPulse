const { isTrackingStale } = require('../utils/time');
const config = require('../config/env');

/**
 * Shared read/query helpers for Trains, Stations, Routes, Schedules, and TrackingRecords.
 */
class TrainQueryService {
  constructor(db) {
    this.db = db;
  }

  getTrainSummaryById(trainId) {
    const row = this.db.prepare(`
      SELECT
        t.*,
        src.code AS source_code, src.name AS source_name, src.city AS source_city,
        dst.code AS destination_code, dst.name AS destination_name, dst.city AS destination_city,
        tr.current_latitude, tr.current_longitude, tr.current_speed_kmph,
        tr.delay_minutes, tr.running_status,
        tr.current_station_id, tr.previous_station_id, tr.next_station_id,
        tr.distance_covered_km, tr.progress_fraction, tr.data_source, tr.is_valid, tr.last_updated_at,
        cs.code AS current_station_code, cs.name AS current_station_name,
        ps.code AS previous_station_code, ps.name AS previous_station_name,
        ns.code AS next_station_code, ns.name AS next_station_name,
        (SELECT scheduled_departure FROM Schedules s1 WHERE s1.train_id = t.id AND s1.stop_order = 1) AS scheduled_departure,
        (SELECT scheduled_arrival FROM Schedules s2 WHERE s2.train_id = t.id ORDER BY s2.stop_order DESC LIMIT 1) AS scheduled_arrival,
        (SELECT MAX(distance_from_source_km) FROM Routes r WHERE r.train_id = t.id) AS total_distance_km
      FROM Trains t
      JOIN Stations src ON src.id = t.source_station_id
      JOIN Stations dst ON dst.id = t.destination_station_id
      LEFT JOIN TrackingRecords tr ON tr.train_id = t.id
      LEFT JOIN Stations cs ON cs.id = tr.current_station_id
      LEFT JOIN Stations ps ON ps.id = tr.previous_station_id
      LEFT JOIN Stations ns ON ns.id = tr.next_station_id
      WHERE t.id = ?
    `).get(trainId);

    return this.enrichTrainSummary(row);
  }

  enrichTrainSummary(row) {
    if (!row) return null;
    const isStale = !row.last_updated_at || isTrackingStale(row.last_updated_at, config.staleThresholdSeconds);
    const hasValidTracking = Boolean(row.is_valid === 1 && row.last_updated_at);
    return {
      ...row,
      is_stale: isStale,
      is_live: hasValidTracking && !isStale && row.running_status !== 'Cancelled'
    };
  }

  getTrainStops(trainId) {
    return this.db.prepare(`
      SELECT
        r.id AS route_id,
        r.train_id,
        r.station_id,
        r.stop_order,
        r.distance_from_source_km,
        r.platform_number,
        r.halt_minutes,
        sc.id AS schedule_id,
        sc.scheduled_arrival,
        sc.scheduled_departure,
        sc.day_offset,
        st.code,
        st.name,
        st.city,
        st.state,
        st.latitude,
        st.longitude
      FROM Routes r
      JOIN Stations st ON st.id = r.station_id
      LEFT JOIN Schedules sc ON sc.train_id = r.train_id AND sc.station_id = r.station_id
      WHERE r.train_id = ?
      ORDER BY r.stop_order ASC
    `).all(trainId);
  }

  searchTrains({ q = '', source = '', destination = '', station = '' } = {}) {
    const params = [];
    let sql = `
      SELECT DISTINCT
        t.*,
        src.code AS source_code, src.name AS source_name, src.city AS source_city,
        dst.code AS destination_code, dst.name AS destination_name, dst.city AS destination_city,
        tr.current_latitude, tr.current_longitude, tr.current_speed_kmph,
        tr.delay_minutes, tr.running_status,
        tr.current_station_id, tr.previous_station_id, tr.next_station_id,
        tr.distance_covered_km, tr.progress_fraction, tr.data_source, tr.is_valid, tr.last_updated_at,
        cs.code AS current_station_code, cs.name AS current_station_name,
        ps.code AS previous_station_code, ps.name AS previous_station_name,
        ns.code AS next_station_code, ns.name AS next_station_name,
        (SELECT scheduled_departure FROM Schedules s1 WHERE s1.train_id = t.id AND s1.stop_order = 1) AS scheduled_departure,
        (SELECT scheduled_arrival FROM Schedules s2 WHERE s2.train_id = t.id ORDER BY s2.stop_order DESC LIMIT 1) AS scheduled_arrival,
        (SELECT MAX(distance_from_source_km) FROM Routes r WHERE r.train_id = t.id) AS total_distance_km
      FROM Trains t
      JOIN Stations src ON src.id = t.source_station_id
      JOIN Stations dst ON dst.id = t.destination_station_id
      LEFT JOIN TrackingRecords tr ON tr.train_id = t.id
      LEFT JOIN Stations cs ON cs.id = tr.current_station_id
      LEFT JOIN Stations ps ON ps.id = tr.previous_station_id
      LEFT JOIN Stations ns ON ns.id = tr.next_station_id
      WHERE t.is_active = 1
    `;

    const trimmedQ = String(q || '').trim();
    if (trimmedQ) {
      const like = `%${trimmedQ}%`;
      sql += `
        AND (
          t.train_number LIKE ?
          OR t.train_name LIKE ?
          OR src.name LIKE ? OR src.code LIKE ? OR src.city LIKE ?
          OR dst.name LIKE ? OR dst.code LIKE ? OR dst.city LIKE ?
          OR EXISTS (
            SELECT 1 FROM Routes r2
            JOIN Stations st2 ON st2.id = r2.station_id
            WHERE r2.train_id = t.id
              AND (st2.name LIKE ? OR st2.code LIKE ? OR st2.city LIKE ?)
          )
        )
      `;
      params.push(like, like, like, like, like, like, like, like, like, like, like);
    }

    const trimmedSource = String(source || '').trim();
    if (trimmedSource) {
      const likeSrc = `%${trimmedSource}%`;
      sql += `
        AND EXISTS (
          SELECT 1 FROM Routes rs
          JOIN Stations ss ON ss.id = rs.station_id
          WHERE rs.train_id = t.id
            AND (ss.code LIKE ? OR ss.name LIKE ? OR ss.city LIKE ?)
        )
      `;
      params.push(likeSrc, likeSrc, likeSrc);
    }

    const trimmedDest = String(destination || '').trim();
    if (trimmedDest) {
      const likeDst = `%${trimmedDest}%`;
      sql += `
        AND EXISTS (
          SELECT 1 FROM Routes rd
          JOIN Stations sd ON sd.id = rd.station_id
          WHERE rd.train_id = t.id
            AND (sd.code LIKE ? OR sd.name LIKE ? OR sd.city LIKE ?)
        )
      `;
      params.push(likeDst, likeDst, likeDst);
    }

    const trimmedStation = String(station || '').trim();
    if (trimmedStation) {
      const likeSt = `%${trimmedStation}%`;
      sql += `
        AND EXISTS (
          SELECT 1 FROM Routes rst
          JOIN Stations sst ON sst.id = rst.station_id
          WHERE rst.train_id = t.id
            AND (sst.code LIKE ? OR sst.name LIKE ? OR sst.city LIKE ?)
        )
      `;
      params.push(likeSt, likeSt, likeSt);
    }

    sql += ' ORDER BY t.train_number ASC';

    let rows = this.db.prepare(sql).all(...params);

    // If both source and destination are specified, verify source stop comes before destination stop on route
    if (trimmedSource && trimmedDest) {
      const sLower = trimmedSource.toLowerCase();
      const dLower = trimmedDest.toLowerCase();
      rows = rows.filter((train) => {
        const stops = this.getTrainStops(train.id);
        const srcIdx = stops.findIndex(
          (st) =>
            st.code.toLowerCase().includes(sLower) ||
            st.name.toLowerCase().includes(sLower) ||
            st.city.toLowerCase().includes(sLower)
        );
        const dstIdx = stops.findIndex(
          (st) =>
            st.code.toLowerCase().includes(dLower) ||
            st.name.toLowerCase().includes(dLower) ||
            st.city.toLowerCase().includes(dLower)
        );
        return srcIdx !== -1 && dstIdx !== -1 && srcIdx < dstIdx;
      });
    }

    return rows.map((r) => this.enrichTrainSummary(r));
  }

  autocomplete(q = '') {
    const trimmed = String(q || '').trim();
    if (!trimmed) return { trains: [], stations: [] };
    const like = `%${trimmed}%`;

    const trains = this.db.prepare(`
      SELECT t.id, t.train_number, t.train_name, src.code AS source_code, dst.code AS destination_code
      FROM Trains t
      JOIN Stations src ON src.id = t.source_station_id
      JOIN Stations dst ON dst.id = t.destination_station_id
      WHERE t.is_active = 1
        AND (t.train_number LIKE ? OR t.train_name LIKE ?)
      ORDER BY t.train_number ASC
      LIMIT 6
    `).all(like, like);

    const stations = this.db.prepare(`
      SELECT id, code, name, city, state
      FROM Stations
      WHERE code LIKE ? OR name LIKE ? OR city LIKE ?
      ORDER BY name ASC
      LIMIT 6
    `).all(like, like, like);

    return { trains, stations };
  }
}

module.exports = { TrainQueryService };
