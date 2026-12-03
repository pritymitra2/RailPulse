const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });

module.exports = {
  port: Number(process.env.PORT) || 5000,
  jwtSecret: process.env.JWT_SECRET || 'railpulse-dev-secret-change-in-production',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  dbPath: process.env.DB_PATH || path.resolve(__dirname, '../../data/railway.db'),
  simulationIntervalMs: Number(process.env.SIMULATION_INTERVAL_MS) || 15000,
  staleThresholdSeconds: Number(process.env.STALE_THRESHOLD_SECONDS) || 90,
  dataSourceMode: process.env.DATA_SOURCE_MODE || 'simulator',
  predictorMode: process.env.PREDICTOR_MODE || 'rule-based',
  corsOrigin: process.env.CORS_ORIGIN || '*'
};
