const { createDataSourceAdapter } = require('../dataSource/DataSourceAdapter');
const { TrainQueryService } = require('../TrainQueryService');
const { NotificationService } = require('../notifications/NotificationService');
const config = require('../../config/env');

/**
 * Periodic Train Movement Simulation Engine.
 * Pulls updates from the configured DataSourceAdapter, maintains one unique TrackingRecord per train,
 * and evaluates passenger alert subscriptions on every update.
 */
class SimulationEngine {
  constructor(db, adapter = createDataSourceAdapter(config.dataSourceMode)) {
    this.db = db;
    this.adapter = adapter;
    this.trainQuery = new TrainQueryService(db);
    this.notifications = new NotificationService(db);
    this.timer = null;
    this.running = false;
    this.lastTickAt = null;
    this.tickCount = 0;
  }

  start(intervalMs = config.simulationIntervalMs) {
    if (this.timer) return;
    this.running = true;
    // Run an initial tick shortly after boot, then on interval
    this.timer = setInterval(() => {
      this.tickAll().catch((err) => {
        console.error('[SimulationEngine] tick error:', err.message);
      });
    }, intervalMs);
    if (typeof this.timer.unref === 'function') {
      this.timer.unref();
    }
  }

  stop() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    this.running = false;
  }

  setAdapterAvailability(available, message = null) {
    this.adapter.setAvailable(available, message);
    if (!available) {
      this.stop();
    } else if (!this.timer) {
      this.start();
    }
  }

  getStatus() {
    return {
      running: this.running,
      tickCount: this.tickCount,
      lastTickAt: this.lastTickAt,
      intervalMs: config.simulationIntervalMs,
      staleThresholdSeconds: config.staleThresholdSeconds,
      dataSource: this.adapter.getStatus()
    };
  }

  async tickAll() {
    if (!this.adapter.available) {
      return { updated: 0, error: this.adapter.lastError };
    }

    const trains = this.db.prepare('SELECT * FROM Trains WHERE is_active = 1').all();
    let updated = 0;

    for (const train of trains) {
      const stops = this.trainQuery.getTrainStops(train.id);
      if (stops.length < 2) continue;

      const currentRecord = this.db.prepare('SELECT * FROM TrackingRecords WHERE train_id = ?').get(train.id);
      const next = await this.adapter.fetchTrainUpdate(train, stops, currentRecord);
      if (!next) continue;

      this.db.prepare(`
        INSERT INTO TrackingRecords (
          train_id, current_latitude, current_longitude, current_speed_kmph, delay_minutes,
          running_status, current_station_id, previous_station_id, next_station_id,
          distance_covered_km, progress_fraction, data_source, is_valid, last_updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'))
        ON CONFLICT(train_id) DO UPDATE SET
          current_latitude = excluded.current_latitude,
          current_longitude = excluded.current_longitude,
          current_speed_kmph = excluded.current_speed_kmph,
          delay_minutes = excluded.delay_minutes,
          running_status = excluded.running_status,
          current_station_id = excluded.current_station_id,
          previous_station_id = excluded.previous_station_id,
          next_station_id = excluded.next_station_id,
          distance_covered_km = excluded.distance_covered_km,
          progress_fraction = excluded.progress_fraction,
          data_source = excluded.data_source,
          is_valid = excluded.is_valid,
          last_updated_at = datetime('now')
      `).run(
        train.id,
        next.current_latitude,
        next.current_longitude,
        next.current_speed_kmph,
        next.delay_minutes,
        next.running_status,
        next.current_station_id,
        next.previous_station_id,
        next.next_station_id,
        next.distance_covered_km,
        next.progress_fraction,
        next.data_source,
        next.is_valid
      );

      this.notifications.evaluateForTrain(train.id);
      updated++;
    }

    this.tickCount++;
    this.lastTickAt = new Date().toISOString();
    return { updated, tickCount: this.tickCount, lastTickAt: this.lastTickAt };
  }
}

module.exports = { SimulationEngine };
