const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { createApp } = require('../src/app');

describe('End-to-End REST API & Simulation Workflow', () => {
  it('supports alerts, feedback, admin CRUD, and simulation tick', async () => {
    const { app, db } = createApp({ dbPath: ':memory:', startSimulation: false, seedOnBoot: true });
    const server = app.listen(0);
    const baseUrl = `http://127.0.0.1:${server.address().port}`;

    try {
      // 1. Health check
      const health = await (await fetch(`${baseUrl}/api/health`)).json();
      assert.equal(health.status, 'ok');

      // 2. Login as passenger
      const pLogin = await (
        await fetch(`${baseUrl}/api/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: 'passenger@railpulse.in', password: 'Passenger@123' })
        })
      ).json();
      assert.ok(pLogin.token);

      // 3. Subscribe to delay alert on train 12301 (already 14m delayed -> auto-triggers Sent)
      const trainList = await (await fetch(`${baseUrl}/api/trains?q=12301`)).json();
      const train12301 = trainList.trains[0];
      assert.ok(train12301);

      const subRes = await fetch(`${baseUrl}/api/notifications/subscribe`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${pLogin.token}`
        },
        body: JSON.stringify({
          trainId: train12301.id,
          alertType: 'train_delayed',
          thresholdMinutes: 10
        })
      });
      assert.equal(subRes.status, 201);
      const subJson = await subRes.json();
      assert.equal(subJson.notification.delivery_status, 'Sent');

      // 4. Submit passenger feedback
      const fbRes = await fetch(`${baseUrl}/api/feedback`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${pLogin.token}`
        },
        body: JSON.stringify({
          trainId: train12301.id,
          rating: 5,
          comment: 'Accurate ETA and super clean mobile UI.'
        })
      });
      assert.equal(fbRes.status, 201);

      // 5. Login as admin and verify overview, tick simulation, and station creation
      const aLogin = await (
        await fetch(`${baseUrl}/api/auth/login`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: 'admin@railpulse.in', password: 'Admin@123' })
        })
      ).json();

      const ov = await (
        await fetch(`${baseUrl}/api/admin/overview`, {
          headers: { Authorization: `Bearer ${aLogin.token}` }
        })
      ).json();
      assert.ok(ov.counts.trains >= 15);
      assert.ok(ov.counts.stations >= 25);

      const tickRes = await fetch(`${baseUrl}/api/admin/simulation/tick`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${aLogin.token}` }
      });
      assert.equal(tickRes.status, 200);
      const tickJson = await tickRes.json();
      assert.ok(tickJson.result.updated >= 15);

      const stCreate = await fetch(`${baseUrl}/api/admin/stations`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${aLogin.token}`
        },
        body: JSON.stringify({
          code: 'RNC',
          name: 'Ranchi Junction',
          city: 'Ranchi',
          state: 'Jharkhand',
          latitude: 23.3441,
          longitude: 85.3096
        })
      });
      assert.equal(stCreate.status, 201);
    } finally {
      server.close();
      db.close();
    }
  });
});
