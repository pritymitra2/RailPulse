/**
 * Time, distance, and staleness utilities.
 */

function parseHHMM(hhmm) {
  if (!hhmm || typeof hhmm !== 'string') return null;
  const parts = hhmm.trim().split(':');
  if (parts.length !== 2) return null;
  const hours = Number(parts[0]);
  const minutes = Number(parts[1]);
  if (!Number.isInteger(hours) || !Number.isInteger(minutes) || hours < 0 || hours > 23 || minutes < 0 || minutes > 59) {
    return null;
  }
  return hours * 60 + minutes;
}

function formatMinutesAsHHMM(totalMinutes) {
  const minsInDay = 24 * 60;
  const wrapped = ((Math.round(totalMinutes) % minsInDay) + minsInDay) % minsInDay;
  const hh = String(Math.floor(wrapped / 60)).padStart(2, '0');
  const mm = String(wrapped % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

/**
 * Add delayMinutes to a scheduled HH:MM string (with day_offset awareness).
 */
function addMinutesToSchedule(hhmm, dayOffset = 0, deltaMinutes = 0) {
  const base = parseHHMM(hhmm);
  if (base === null) return { time: null, dayOffset };
  const absolute = dayOffset * 1440 + base + Math.round(deltaMinutes);
  const newDayOffset = Math.floor(absolute / 1440);
  return {
    time: formatMinutesAsHHMM(absolute),
    dayOffset: newDayOffset
  };
}

/**
 * Difference in minutes between two schedule points (b - a) accounting for dayOffset.
 */
function diffScheduleMinutes(hhmmA, dayA, hhmmB, dayB) {
  const minA = parseHHMM(hhmmA);
  const minB = parseHHMM(hhmmB);
  if (minA === null || minB === null) return null;
  return (dayB * 1440 + minB) - (dayA * 1440 + minA);
}

/**
 * Haversine distance in kilometers between two lat/lng points.
 */
function haversineKm(lat1, lon1, lat2, lon2) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) *
    Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Parse SQLite UTC datetime string ('YYYY-MM-DD HH:MM:SS' or ISO) into epoch ms.
 */
function parseDbTimestampMs(ts) {
  if (!ts) return 0;
  if (ts.includes('T')) return Date.parse(ts);
  return Date.parse(ts.replace(' ', 'T') + 'Z');
}

/**
 * Check if a tracking timestamp is stale relative to thresholdSeconds.
 */
function isTrackingStale(lastUpdatedAt, thresholdSeconds = 90) {
  const ms = parseDbTimestampMs(lastUpdatedAt);
  if (!ms || Number.isNaN(ms)) return true;
  const ageSeconds = (Date.now() - ms) / 1000;
  return ageSeconds > thresholdSeconds;
}

module.exports = {
  parseHHMM,
  formatMinutesAsHHMM,
  addMinutesToSchedule,
  diffScheduleMinutes,
  haversineKm,
  parseDbTimestampMs,
  isTrackingStale
};
