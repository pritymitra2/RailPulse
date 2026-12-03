const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { PredictionService } = require('../src/services/prediction/PredictionService');
const { addMinutesToSchedule } = require('../src/utils/time');

describe('ETA Calculation & Prediction Service', () => {
  const sampleTrain = {
    id: 1,
    train_number: '12301',
    train_name: 'Howrah - New Delhi Rajdhani Express',
    average_speed_kmph: 88
  };

  const sampleStops = [
    {
      station_id: 1,
      code: 'HWH',
      name: 'Howrah Junction',
      stop_order: 1,
      distance_from_source_km: 0,
      platform_number: '9',
      halt_minutes: 0,
      scheduled_arrival: null,
      scheduled_departure: '16:50',
      day_offset: 0,
      latitude: 22.5839,
      longitude: 88.3426
    },
    {
      station_id: 2,
      code: 'DHN',
      name: 'Dhanbad Junction',
      stop_order: 2,
      distance_from_source_km: 259,
      platform_number: '1',
      halt_minutes: 5,
      scheduled_arrival: '19:45',
      scheduled_departure: '19:50',
      day_offset: 0,
      latitude: 23.7908,
      longitude: 86.4292
    },
    {
      station_id: 3,
      code: 'CNB',
      name: 'Kanpur Central',
      stop_order: 3,
      distance_from_source_km: 1007,
      platform_number: '2',
      halt_minutes: 5,
      scheduled_arrival: '04:40',
      scheduled_departure: '04:45',
      day_offset: 1,
      latitude: 26.4539,
      longitude: 80.3510
    }
  ];

  it('adds delay minutes across midnight day_offset accurately', () => {
    const shifted = addMinutesToSchedule('23:50', 0, 25);
    assert.equal(shifted.time, '00:15');
    assert.equal(shifted.dayOffset, 1);
  });

  it('calculates predicted ETA and remaining distance for an upcoming station', () => {
    const service = new PredictionService('rule-based');
    const tracking = {
      train_id: 1,
      current_latitude: 24.8,
      current_longitude: 84.9,
      current_speed_kmph: 85,
      delay_minutes: 15,
      running_status: 'Delayed',
      current_station_id: null,
      previous_station_id: 2,
      next_station_id: 3,
      distance_covered_km: 500,
      progress_fraction: 0.5,
      is_valid: 1,
      last_updated_at: new Date().toISOString()
    };

    const eta = service.predictForStation({
      train: sampleTrain,
      stops: sampleStops,
      tracking,
      stationId: 3
    });

    assert.equal(eta.available, true);
    assert.equal(eta.scheduledArrival, '04:40');
    assert.ok(eta.predictedArrival);
    assert.ok(eta.delayMinutes >= 10);
    assert.equal(eta.remainingDistanceKm, 507);
    assert.equal(eta.passed, false);
  });

  it('refuses to predict a live ETA when a train is Cancelled', () => {
    const service = new PredictionService('rule-based');
    const tracking = {
      train_id: 1,
      current_latitude: 22.5839,
      current_longitude: 88.3426,
      current_speed_kmph: 0,
      delay_minutes: 0,
      running_status: 'Cancelled',
      distance_covered_km: 0,
      is_valid: 1,
      last_updated_at: new Date().toISOString()
    };

    const eta = service.predictForStation({
      train: sampleTrain,
      stops: sampleStops,
      tracking,
      stationId: 3
    });

    assert.equal(eta.available, false);
    assert.equal(eta.status, 'Cancelled');
    assert.equal(eta.predictedArrival, null);
  });
});
