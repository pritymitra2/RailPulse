const config = require('./config/env');
const { createApp } = require('./app');

const { app, simulationEngine } = createApp();

const server = app.listen(config.port, () => {
  console.log(`RailPulse Backend API listening on http://localhost:${config.port}`);
  console.log(`Simulation interval: ${config.simulationIntervalMs}ms | Data source: ${config.dataSourceMode}`);
});

function shutdown() {
  simulationEngine.stop();
  server.close(() => process.exit(0));
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
