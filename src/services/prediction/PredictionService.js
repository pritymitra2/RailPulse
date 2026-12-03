const { addMinutesToSchedule, diffScheduleMinutes, haversineKm, isTrackingStale } = require('../../utils/time');
const config = require('../../config/env');

/**
 * Separate, replaceable Arrival Time Prediction Service.
 * Uses current location, distance to target station, current speed, scheduled time,
 * previous/current delays, and intermediate route halt information.
 * Designed with a clean predictor interface so an AI/ML predictor can replace RuleBasedEtaPredictor later.
 */

class RuleBasedEtaPredictor {
  constructor() {
    this.modelName = 'RuleBasedPhysicsPredictor-v1';
  }

  /**
   * Predict ETA for a target stop along the train's route.
   * @param {Object} context
   * @param {Object} context.train
   * @param {Array} context.stops - Ordered route + schedule stops
   * @param {Object} context.tracking - Current TrackingRecords row
   * @param {Object} context.targetStop - Target stop object from stops
   */
  predictStop({ train, stops, tracking, targetStop }) {
    if (!tracking || tracking.is_valid === 0) {
      return {
        available: false,
        reason: 'Live tracking data is currently unavailable for this train.',
        isStale: true,
        predictorModel: this.modelName
      };
    }

    const isStale = isTrackingStale(tracking.last_updated_at, config.staleThresholdSeconds);
    const status = tracking.running_status;
    const scheduledTime = targetStop.scheduled_arrival || targetStop.scheduled_departure;
    const scheduledDeparture = targetStop.scheduled_departure || targetStop.scheduled_arrival;

    if (status === 'Cancelled') {
      return {
        available: false,
        status: 'Cancelled',
        reason: 'Train is cancelled. No arrival prediction available.',
        scheduledArrival: targetStop.scheduled_arrival,
        scheduledDeparture: targetStop.scheduled_departure,
        scheduledDayOffset: targetStop.day_offset,
        predictedArrival: null,
        predictedDeparture: null,
        delayMinutes: 0,
        isStale,
        predictorModel: this.modelName
      };
    }

    const coveredKm = Number(tracking.distance_covered_km || 0);
    const targetKm = Number(targetStop.distance_from_source_km || 0);
    const remainingKm = Math.max(0, Number((targetKm - coveredKm).toFixed(2)));
    const directGeoKm = Number(
      haversineKm(
        tracking.current_latitude,
        tracking.current_longitude,
        targetStop.latitude,
        targetStop.longitude
      ).toFixed(2)
    );

    const passed = status === 'Arrived' || (coveredKm >= targetKm && targetStop.stop_order > 1 && status !== 'Not Started');

    // Effective speed blends current live speed and train average speed
    const avgSpeed = Math.max(30, Number(train.average_speed_kmph || 65));
    const liveSpeed = Number(tracking.current_speed_kmph || 0);
    const effectiveSpeed = liveSpeed > 15
      ? Number((liveSpeed * 0.65 + avgSpeed * 0.35).toFixed(1))
      : avgSpeed;

    // Count intermediate halts between current position and target stop
    const intermediateStops = stops.filter(
      (s) => s.distance_from_source_km > coveredKm && s.stop_order < targetStop.stop_order
    );
    const upcomingHaltMinutes = intermediateStops.reduce((sum, s) => sum + (Number(s.halt_minutes) || 0), 0);

    const currentDelay = Number(tracking.delay_minutes || 0);

    // Estimate expected schedule travel minutes from current position to target stop
    let predictedDelayMinutes = currentDelay;

    if (!passed && status !== 'Not Started' && remainingKm > 0) {
      const estimatedTravelMinutes = (remainingKm / effectiveSpeed) * 60 + upcomingHaltMinutes;

      // Find previous stop reference to compare schedule pace vs live speed
      const prevStop = stops
        .slice()
        .reverse()
        .find((s) => s.distance_from_source_km <= coveredKm) || stops[0];

      const refTime = prevStop.scheduled_departure || prevStop.scheduled_arrival;
      const schedSpanMins = diffScheduleMinutes(refTime, prevStop.day_offset, scheduledTime, targetStop.day_offset);

      if (schedSpanMins && schedSpanMins > 0 && prevStop.stop_order < targetStop.stop_order) {
        const segTotalKm = Math.max(1, targetKm - prevStop.distance_from_source_km);
        const remainingRatio = Math.min(1, remainingKm / segTotalKm);
        const scheduledRemainingMins = schedSpanMins * remainingRatio;
        const speedDriftMins = Math.round((estimatedTravelMinutes - scheduledRemainingMins) * 0.35);
        // Clamp recovery/extra delay realistically so predictions don't jump erratically
        const clampedDrift = Math.max(-Math.min(10, Math.floor(currentDelay * 0.4)), Math.min(25, speedDriftMins));
        predictedDelayMinutes = Math.max(0, currentDelay + clampedDrift);
      }
    }

    const predArr = targetStop.scheduled_arrival
      ? addMinutesToSchedule(targetStop.scheduled_arrival, targetStop.day_offset, predictedDelayMinutes)
      : { time: null, dayOffset: targetStop.day_offset };

    const predDep = targetStop.scheduled_departure
      ? addMinutesToSchedule(targetStop.scheduled_departure, targetStop.day_offset, predictedDelayMinutes)
      : { time: null, dayOffset: targetStop.day_offset };

    const estimatedTravelMinutes = status === 'Not Started'
      ? Math.round((targetKm / avgSpeed) * 60)
      : Math.round((remainingKm / effectiveSpeed) * 60 + upcomingHaltMinutes);

    return {
      available: true,
      isStale,
      status: passed ? 'Passed' : status,
      passed,
      stationId: targetStop.station_id,
      stationCode: targetStop.code,
      stationName: targetStop.name,
      stopOrder: targetStop.stop_order,
      platformNumber: targetStop.platform_number,
      scheduledArrival: targetStop.scheduled_arrival,
      scheduledDeparture: targetStop.scheduled_departure,
      scheduledDayOffset: targetStop.day_offset,
      predictedArrival: predArr.time,
      predictedArrivalDayOffset: predArr.dayOffset,
      predictedDeparture: predDep.time,
      predictedDepartureDayOffset: predDep.dayOffset,
      delayMinutes: predictedDelayMinutes,
      currentDelayMinutes: currentDelay,
      remainingDistanceKm: remainingKm,
      directGeoDistanceKm: directGeoKm,
      effectiveSpeedKmph: effectiveSpeed,
      upcomingHaltMinutes,
      estimatedTravelMinutes,
      lastUpdatedAt: tracking.last_updated_at,
      predictorModel: this.modelName,
      factors: {
        currentSpeedKmph: liveSpeed,
        averageSpeedKmph: avgSpeed,
        currentDelayMinutes: currentDelay,
        remainingRouteKm: remainingKm,
        intermediateStopsCount: intermediateStops.length,
        upcomingHaltMinutes
      }
    };
  }
}

/**
 * Future-ready ML predictor stub (for historical delay patterns & weather/congestion features).
 */
class MlEtaPredictorStub extends RuleBasedEtaPredictor {
  constructor() {
    super();
    this.modelName = 'HistoricalMLPredictor-Stub-v0';
  }
}

class PredictionService {
  constructor(mode = config.predictorMode) {
    this.setMode(mode);
  }

  setMode(mode) {
    this.mode = mode === 'ml-stub' ? 'ml-stub' : 'rule-based';
    this.predictor = this.mode === 'ml-stub'
      ? new MlEtaPredictorStub()
      : new RuleBasedEtaPredictor();
  }

  predictForStation({ train, stops, tracking, stationId }) {
    const targetStop = stops.find((s) => Number(s.station_id) === Number(stationId));
    if (!targetStop) {
      return null;
    }
    return this.predictor.predictStop({ train, stops, tracking, targetStop });
  }

  buildRouteTimeline({ train, stops, tracking }) {
    return stops.map((stop) => {
      const prediction = this.predictor.predictStop({ train, stops, tracking, targetStop: stop });
      const isCurrent = tracking && Number(tracking.current_station_id) === Number(stop.station_id);
      const isNext = tracking && Number(tracking.next_station_id) === Number(stop.station_id);
      const isPrevious = tracking && Number(tracking.previous_station_id) === Number(stop.station_id);

      let timelineState = 'upcoming';
      if (tracking && tracking.running_status === 'Cancelled') {
        timelineState = 'cancelled';
      } else if (isCurrent) {
        timelineState = 'current';
      } else if (prediction.passed) {
        timelineState = 'passed';
      } else if (isNext) {
        timelineState = 'next';
      }

      return {
        ...stop,
        timelineState,
        isCurrent: Boolean(isCurrent),
        isNext: Boolean(isNext),
        isPrevious: Boolean(isPrevious),
        prediction
      };
    });
  }
}

module.exports = {
  RuleBasedEtaPredictor,
  MlEtaPredictorStub,
  PredictionService
};
