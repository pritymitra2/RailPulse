const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { getDb } = require('../src/db/database');
const { seedDatabase } = require('../src/db/seed');
const { TrainQueryService } = require('../src/services/TrainQueryService');

describe('Train Search & Autocomplete', () => {
  it('finds trains by train number, train name, and intermediate station', () => {
    const db = getDb(':memory:');
    seedDatabase(db);
    const service = new TrainQueryService(db);

    const byNum = service.searchTrains({ q: '12301' });
    assert.equal(byNum.length, 1);
    assert.equal(byNum[0].train_number, '12301');

    const byName = service.searchTrains({ q: 'Vande Bharat' });
    assert.ok(byName.some((t) => t.train_number === '22301'));

    const byStation = service.searchTrains({ station: 'Kanpur' });
    assert.ok(byStation.length >= 3);
  });

  it('filters source -> destination respecting route direction', () => {
    const db = getDb(':memory:');
    seedDatabase(db);
    const service = new TrainQueryService(db);

    const hwhToNdls = service.searchTrains({ source: 'HWH', destination: 'NDLS' });
    assert.ok(hwhToNdls.some((t) => t.train_number === '12301'));
    assert.ok(!hwhToNdls.some((t) => t.train_number === '12302'));
  });

  it('returns autocomplete suggestions for trains and stations', () => {
    const db = getDb(':memory:');
    seedDatabase(db);
    const service = new TrainQueryService(db);

    const res = service.autocomplete('Howrah');
    assert.ok(res.trains.length >= 1);
    assert.ok(res.stations.some((s) => s.code === 'HWH'));
  });
});
