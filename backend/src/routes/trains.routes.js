const express = require('express');
const { optionalAuth } = require('../middleware/auth');
const { TrainQueryService } = require('../services/TrainQueryService');
const { PredictionService } = require('../services/prediction/PredictionService');

function createTrainsRouter(db, simulationEngine) {
  const router = express.Router();
  const trainQuery = new TrainQueryService(db);
  const predictionService = new PredictionService();

  router.get('/stations', (_req, res) => {
    const stations = db.prepare('SELECT * FROM Stations ORDER BY name ASC').all();
    res.json({ stations });
  });

  router.get('/autocomplete', (req, res) => {
    const q = req.query.q || '';
    const suggestions = trainQuery.autocomplete(q);
    res.json(suggestions);
  });

  router.get('/', optionalAuth, (req, res) => {
    const { q = '', source = '', destination = '', station = '' } = req.query;
    const trains = trainQuery.searchTrains({ q, source, destination, station });

    // Record recent search if user is logged in and a meaningful query was provided
    const searchLabel = [q, source && destination ? `${source} to ${destination}` : (source || destination || station)]
      .filter(Boolean)
      .join(' ')
      .trim();

    if (req.user && searchLabel) {
      db.prepare('INSERT INTO RecentSearches (user_id, query) VALUES (?, ?)').run(req.user.id, searchLabel);
    }

    res.json({
      count: trains.length,
      trains,
      dataSource: simulationEngine ? simulationEngine.getStatus().dataSource : null
    });
  });

  router.get('/:id', (req, res) => {
    const train = trainQuery.getTrainSummaryById(req.params.id);
    if (!train) {
      return res.status(404).json({ error: 'Train not found.' });
    }
    const stops = trainQuery.getTrainStops(train.id);
    const tracking = db.prepare('SELECT * FROM TrackingRecords WHERE train_id = ?').get(train.id);
    const timeline = predictionService.buildRouteTimeline({ train, stops, tracking });

    return res.json({
      train,
      stops,
      timeline,
      dataSource: simulationEngine ? simulationEngine.getStatus().dataSource : null
    });
  });

  router.get('/:id/tracking', (req, res) => {
    const train = trainQuery.getTrainSummaryById(req.params.id);
    if (!train) {
      return res.status(404).json({ error: 'Train not found.' });
    }

    const sourceStatus = simulationEngine ? simulationEngine.getStatus() : null;
    const tracking = db.prepare('SELECT * FROM TrackingRecords WHERE train_id = ?').get(train.id);
    if (!tracking || tracking.is_valid === 0) {
      return res.status(503).json({
        error: 'Live tracking data is unavailable for this train. Please try again later.',
        train,
        dataSource: sourceStatus ? sourceStatus.dataSource : null
      });
    }

    const stops = trainQuery.getTrainStops(train.id);
    const timeline = predictionService.buildRouteTimeline({ train, stops, tracking });

    return res.json({
      train,
      tracking: {
        ...tracking,
        is_stale: train.is_stale,
        is_live: train.is_live
      },
      timeline,
      dataSource: sourceStatus ? sourceStatus.dataSource : null
    });
  });

  router.get('/:id/eta', (req, res) => {
    const train = trainQuery.getTrainSummaryById(req.params.id);
    if (!train) {
      return res.status(404).json({ error: 'Train not found.' });
    }

    const stops = trainQuery.getTrainStops(train.id);
    const stationId = Number(req.query.stationId || (stops[stops.length - 1] && stops[stops.length - 1].station_id));
    if (!stationId) {
      return res.status(400).json({ error: 'stationId is required.' });
    }

    const tracking = db.prepare('SELECT * FROM TrackingRecords WHERE train_id = ?').get(train.id);
    const prediction = predictionService.predictForStation({
      train,
      stops,
      tracking,
      stationId
    });

    if (!prediction) {
      return res.status(404).json({ error: 'Selected station is not on this train route.' });
    }

    return res.json({
      train,
      prediction,
      stops,
      dataSource: simulationEngine ? simulationEngine.getStatus().dataSource : null
    });
  });

  return router;
}

module.exports = { createTrainsRouter };
