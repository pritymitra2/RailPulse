/**
 * Replaceable Data Source Adapter interface & implementations.
 * Allows switching between the built-in Simulator and a live external feed (e.g. NTES).
 */

class BaseDataSourceAdapter {
  constructor(name) {
    this.name = name;
    this.available = true;
    this.lastSyncAt = new Date().toISOString();
    this.lastError = null;
  }

  getStatus() {
    return {
      adapterName: this.name,
      available: this.available,
      lastSyncAt: this.lastSyncAt,
      lastError: this.lastError
    };
  }

  setAvailable(available, errorMessage = null) {
    this.available = Boolean(available);
    this.lastError = this.available ? null : (errorMessage || 'Data source temporarily unavailable');
  }

  /**
   * Fetch/generate next running state for a single train given its route & current tracking record.
   * Must be implemented by subclasses.
   */
  // eslint-disable-next-line no-unused-vars
  async fetchTrainUpdate(train, routeStops, currentRecord) {
    throw new Error('fetchTrainUpdate() must be implemented by a DataSourceAdapter subclass');
  }
}

/**
 * Realistic simulation adapter: advances trains smoothly along their station corridor,
 * introduces plausible speed variations and small delay drift, and handles Cancelled / Not Started / Arrived.
 */
class SimulatedDataSourceAdapter extends BaseDataSourceAdapter {
  constructor() {
    super('SIMULATOR');
  }

  async fetchTrainUpdate(train, routeStops, currentRecord) {
    if (!this.available) {
      throw new Error(this.lastError || 'Simulated data source offline');
    }

    if (!routeStops || routeStops.length < 2) {
      return null;
    }

    const totalKm = routeStops[routeStops.length - 1].distance_from_source_km || 1;
    const prevStatus = currentRecord ? currentRecord.running_status : 'Not Started';

    if (prevStatus === 'Cancelled') {
      const origin = routeStops[0];
      return {
        current_latitude: origin.latitude,
        current_longitude: origin.longitude,
        current_speed_kmph: 0,
        delay_minutes: 0,
        running_status: 'Cancelled',
        current_station_id: origin.station_id,
        previous_station_id: null,
        next_station_id: routeStops[1].station_id,
        distance_covered_km: 0,
        progress_fraction: 0,
        data_source: this.name,
        is_valid: 1
      };
    }

    if (prevStatus === 'Not Started') {
      // Keep Not Started until manually started or low chance to depart
      const origin = routeStops[0];
      return {
        current_latitude: origin.latitude,
        current_longitude: origin.longitude,
        current_speed_kmph: 0,
        delay_minutes: currentRecord ? currentRecord.delay_minutes : 0,
        running_status: 'Not Started',
        current_station_id: origin.station_id,
        previous_station_id: null,
        next_station_id: routeStops[1].station_id,
        distance_covered_km: 0,
        progress_fraction: 0,
        data_source: this.name,
        is_valid: 1
      };
    }

    if (prevStatus === 'Arrived') {
      const dest = routeStops[routeStops.length - 1];
      const prev = routeStops[routeStops.length - 2];
      return {
        current_latitude: dest.latitude,
        current_longitude: dest.longitude,
        current_speed_kmph: 0,
        delay_minutes: currentRecord ? currentRecord.delay_minutes : 0,
        running_status: 'Arrived',
        current_station_id: dest.station_id,
        previous_station_id: prev.station_id,
        next_station_id: null,
        distance_covered_km: totalKm,
        progress_fraction: 1,
        data_source: this.name,
        is_valid: 1
      };
    }

    // Active running train: advance distance realistically
    const avgSpeed = train.average_speed_kmph || 65;
    const currentSpeed = currentRecord && currentRecord.current_speed_kmph > 0
      ? currentRecord.current_speed_kmph
      : avgSpeed;

    // Speed fluctuation within +-12% of average speed
    const speedDelta = (Math.random() - 0.48) * (avgSpeed * 0.12);
    const nextSpeed = Math.round(Math.max(avgSpeed * 0.65, Math.min(avgSpeed * 1.18, currentSpeed + speedDelta)));

    // Advance smoothly: ~0.008 to 0.018 of route per 15s tick (visible movement on map without finishing too fast)
    const stepKm = Math.max(1.8, (nextSpeed / 3600) * 180); // accelerated simulation step (~3 mins simulated per tick)
    const prevCovered = currentRecord ? currentRecord.distance_covered_km : 0;
    const nextCovered = Math.min(totalKm, Number((prevCovered + stepKm).toFixed(2)));
    const nextProgress = Number((nextCovered / totalKm).toFixed(4));

    // Delay drift (-1 to +2 min occasionally)
    const prevDelay = currentRecord ? currentRecord.delay_minutes : 0;
    let delayDelta = 0;
    const roll = Math.random();
    if (roll < 0.22) delayDelta = 1;
    else if (roll < 0.30) delayDelta = 2;
    else if (roll > 0.84 && prevDelay > 0) delayDelta = -1;

    const nextDelay = Math.max(0, prevDelay + delayDelta);
    const arrived = nextProgress >= 0.999;

    if (arrived) {
      const dest = routeStops[routeStops.length - 1];
      const prev = routeStops[routeStops.length - 2];
      this.lastSyncAt = new Date().toISOString();
      return {
        current_latitude: dest.latitude,
        current_longitude: dest.longitude,
        current_speed_kmph: 0,
        delay_minutes: nextDelay,
        running_status: 'Arrived',
        current_station_id: dest.station_id,
        previous_station_id: prev.station_id,
        next_station_id: null,
        distance_covered_km: totalKm,
        progress_fraction: 1,
        data_source: this.name,
        is_valid: 1
      };
    }

    let prevStop = routeStops[0];
    let nextStop = routeStops[routeStops.length - 1];
    for (let i = 0; i < routeStops.length - 1; i++) {
      if (nextCovered >= routeStops[i].distance_from_source_km && nextCovered <= routeStops[i + 1].distance_from_source_km) {
        prevStop = routeStops[i];
        nextStop = routeStops[i + 1];
        break;
      }
    }

    const segLen = Math.max(1, nextStop.distance_from_source_km - prevStop.distance_from_source_km);
    const segFrac = Math.max(0, Math.min(1, (nextCovered - prevStop.distance_from_source_km) / segLen));
    const lat = Number((prevStop.latitude + (nextStop.latitude - prevStop.latitude) * segFrac).toFixed(5));
    const lng = Number((prevStop.longitude + (nextStop.longitude - prevStop.longitude) * segFrac).toFixed(5));

    const atStation = segFrac < 0.08;
    const runningStatus = nextDelay >= 10 ? 'Delayed' : 'On Time';
    this.lastSyncAt = new Date().toISOString();

    return {
      current_latitude: lat,
      current_longitude: lng,
      current_speed_kmph: atStation ? Math.round(nextSpeed * 0.4) : nextSpeed,
      delay_minutes: nextDelay,
      running_status: runningStatus,
      current_station_id: atStation ? prevStop.station_id : null,
      previous_station_id: prevStop.station_id,
      next_station_id: nextStop.station_id,
      distance_covered_km: nextCovered,
      progress_fraction: nextProgress,
      data_source: this.name,
      is_valid: 1
    };
  }
}

/**
 * Future-ready NTES / external live feed adapter stub.
 * Demonstrates the pluggable interface for real API integration.
 */
class ExternalNtesAdapterStub extends BaseDataSourceAdapter {
  constructor() {
    super('NTES_EXTERNAL_STUB');
    this.available = false;
    this.lastError = 'External NTES API key not configured. Switch back to SIMULATOR or configure NTES_API_KEY.';
  }

  async fetchTrainUpdate() {
    throw new Error(this.lastError);
  }
}

function createDataSourceAdapter(mode = 'simulator') {
  if (mode === 'ntes-stub') {
    return new ExternalNtesAdapterStub();
  }
  return new SimulatedDataSourceAdapter();
}

module.exports = {
  BaseDataSourceAdapter,
  SimulatedDataSourceAdapter,
  ExternalNtesAdapterStub,
  createDataSourceAdapter
};
