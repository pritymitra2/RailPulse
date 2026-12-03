const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const config = require('./config/env');
const { getDb } = require('./db/database');
const { seedDatabase } = require('./db/seed');
const { SimulationEngine } = require('./services/simulation/SimulationEngine');
const { createAuthRouter } = require('./routes/auth.routes');
const { createTrainsRouter } = require('./routes/trains.routes');
const { createPassengerRouter } = require('./routes/passenger.routes');
const { createNotificationsRouter } = require('./routes/notifications.routes');
const { createFeedbackRouter } = require('./routes/feedback.routes');
const { createAdminRouter } = require('./routes/admin.routes');

function createApp({ dbPath, startSimulation = true, seedOnBoot = true } = {}) {
  const db = getDb(dbPath);
  if (seedOnBoot) {
    seedDatabase(db);
  }

  const simulationEngine = new SimulationEngine(db);
  if (startSimulation) {
    simulationEngine.start();
  }

  const app = express();
  app.use(helmet({ crossOriginResourcePolicy: false }));
  app.use(cors({ origin: config.corsOrigin }));
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', (_req, res) => {
    const simStatus = simulationEngine.getStatus();
    res.json({
      status: simStatus.dataSource.available ? 'ok' : 'degraded',
      service: 'Railway Tracking & Arrival Time Prediction System',
      timestamp: new Date().toISOString(),
      simulation: simStatus
    });
  });

  app.use('/api/auth', createAuthRouter(db));
  app.use('/api/trains', createTrainsRouter(db, simulationEngine));
  app.use('/api/passenger', createPassengerRouter(db));
  app.use('/api/notifications', createNotificationsRouter(db));
  app.use('/api/feedback', createFeedbackRouter(db));
  app.use('/api/admin', createAdminRouter(db, simulationEngine));

  app.use('/api/*', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // eslint-disable-next-line no-unused-vars
  app.use((err, _req, res, _next) => {
    console.error('[API Error]', err);
    res.status(500).json({ error: 'An unexpected server error occurred.' });
  });

  return { app, db, simulationEngine };
}

module.exports = { createApp };
