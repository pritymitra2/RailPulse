import React, { useEffect, useState, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import { RefreshCw, AlertTriangle, Clock, Bell, Navigation, Pause, Play } from 'lucide-react';
import { apiRequest, formatLastUpdated } from '../utils/api';
import { StatusBadge } from '../components/StatusBadge';
import { TrainMap } from '../components/TrainMap';

export function LiveTrackingPage() {
  const { trainId } = useParams();
  const [data, setData] = useState(null);
  const [selectedStationId, setSelectedStationId] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [countdown, setCountdown] = useState(15);

  const fetchTracking = useCallback(async () => {
    try {
      const res = await apiRequest(`/trains/${trainId}/tracking`);
      setData(res);
      setError('');
      setCountdown(15);
      setSelectedStationId((prev) => {
        if (prev) return prev;
        const nextStop = res.timeline?.find((s) => s.isNext) || res.timeline?.[res.timeline.length - 1];
        return nextStop ? String(nextStop.station_id) : '';
      });
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [trainId]);

  useEffect(() => {
    fetchTracking();
  }, [fetchTracking]);

  useEffect(() => {
    if (!autoRefresh) return undefined;
    const timer = setInterval(() => {
      setCountdown((c) => {
        if (c <= 1) {
          fetchTracking();
          return 15;
        }
        return c - 1;
      });
    }, 1000);
    return () => clearInterval(timer);
  }, [autoRefresh, fetchTracking]);

  if (loading) return <div className="card">Loading live tracking telemetry...</div>;
  if (error && !data) {
    return (
      <div className="banner banner-danger">
        <AlertTriangle size={20} />
        <div>
          <strong>Live Tracking Unavailable:</strong> {error}
        </div>
      </div>
    );
  }

  const { train, tracking, timeline, dataSource } = data || {};
  const selectedStop = timeline?.find((s) => String(s.station_id) === String(selectedStationId));
  const selectedEta = selectedStop?.prediction;
  const isStaleOrOffline = tracking?.is_stale || (dataSource && !dataSource.available);

  return (
    <div>
      <div className="card" style={{ marginBottom: '1rem' }}>
        <div className="flex-between" style={{ marginBottom: '0.5rem' }}>
          <div>
            <span className="mono" style={{ fontWeight: 800, color: 'var(--primary)', fontSize: '1.2rem', marginRight: 8 }}>
              #{train?.train_number}
            </span>
            <h1 style={{ display: 'inline', fontSize: '1.45rem', margin: 0 }}>{train?.train_name}</h1>
          </div>
          <StatusBadge
            status={tracking?.running_status}
            delayMinutes={tracking?.delay_minutes}
            isStale={isStaleOrOffline}
          />
        </div>

        {isStaleOrOffline && (
          <div className="banner banner-warning" style={{ marginTop: '0.6rem' }}>
            <AlertTriangle size={20} />
            <div>
              <strong>Not live:</strong> Live feed is paused or stale ({dataSource?.lastError || 'Refresh overdue'}).
              Last refreshed at <strong>{formatLastUpdated(tracking?.last_updated_at)}</strong>.
            </div>
          </div>
        )}

        {error && (
          <div className="banner banner-danger" style={{ marginTop: '0.6rem' }}>
            <AlertTriangle size={20} /> {error}
          </div>
        )}

        <div className="flex-between" style={{ marginTop: '0.6rem' }}>
          <div className="muted" style={{ fontSize: '0.9rem' }}>
            Last updated at: <strong>{formatLastUpdated(tracking?.last_updated_at)}</strong> &middot;{' '}
            Source: <span className="mono">{tracking?.data_source}</span>
            {autoRefresh && <> &middot; Next refresh in <strong>{countdown}s</strong></>}
          </div>
          <div className="flex-row">
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => setAutoRefresh((v) => !v)}>
              {autoRefresh ? <><Pause size={15} /> Pause Auto-Refresh</> : <><Play size={15} /> Resume Auto-Refresh</>}
            </button>
            <button type="button" className="btn btn-primary btn-sm" onClick={fetchTracking}>
              <RefreshCw size={15} /> Refresh Now
            </button>
            <Link to={`/notifications?trainId=${train?.id}`} className="btn btn-secondary btn-sm">
              <Bell size={15} /> Subscribe Alert
            </Link>
          </div>
        </div>
      </div>

      {/* Station position summary */}
      <div className="grid grid-4" style={{ marginBottom: '1rem' }}>
        <div className="card">
          <div className="eta-box-label">Previous Station</div>
          <div style={{ fontWeight: 700, fontSize: '1.05rem', marginTop: 4 }}>
            {train?.previous_station_name ? `${train.previous_station_name} (${train.previous_station_code})` : 'At Origin'}
          </div>
        </div>
        <div className="card" style={{ borderColor: 'var(--accent)', background: '#fff7ed' }}>
          <div className="eta-box-label">Current Station / Position</div>
          <div style={{ fontWeight: 700, fontSize: '1.05rem', marginTop: 4 }}>
            {train?.current_station_name
              ? `${train.current_station_name} (${train.current_station_code})`
              : `En route (${tracking?.distance_covered_km || 0} / ${train?.total_distance_km || 0} km)`}
          </div>
        </div>
        <div className="card">
          <div className="eta-box-label">Next Station</div>
          <div style={{ fontWeight: 700, fontSize: '1.05rem', marginTop: 4 }}>
            {train?.next_station_name ? `${train.next_station_name} (${train.next_station_code})` : 'Destination Reached'}
          </div>
        </div>
        <div className="card">
          <div className="eta-box-label">Live Speed &amp; Delay</div>
          <div style={{ fontWeight: 700, fontSize: '1.05rem', marginTop: 4 }}>
            <span className="mono">{tracking?.current_speed_kmph || 0} km/h</span> &middot;{' '}
            {tracking?.delay_minutes > 0 ? `+${tracking.delay_minutes} min` : 'On Schedule'}
          </div>
        </div>
      </div>

      {/* Map + Selected Station ETA Card */}
      <div className="grid grid-2" style={{ marginBottom: '1.25rem', alignItems: 'start' }}>
        <div className="card">
          <h2 style={{ marginTop: 0, fontSize: '1.15rem', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Navigation size={18} /> Live Train Position Map
          </h2>
          <TrainMap stops={timeline} tracking={tracking} train={train} />
        </div>

        <div className="card">
          <h2 style={{ marginTop: 0, fontSize: '1.15rem', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Clock size={18} /> Selected Station ETA
          </h2>
          <div className="form-group">
            <label htmlFor="eta-station-select">Select Station on Route</label>
            <select
              id="eta-station-select"
              value={selectedStationId}
              onChange={(e) => setSelectedStationId(e.target.value)}
            >
              {timeline?.map((s) => (
                <option key={s.station_id} value={s.station_id}>
                  #{s.stop_order} {s.name} ({s.code}) — {s.distance_from_source_km} km
                </option>
              ))}
            </select>
          </div>

          {selectedEta && selectedEta.available ? (
            <>
              <div className="eta-compare">
                <div className="eta-box">
                  <div className="eta-box-label">Scheduled Arrival</div>
                  <div className="eta-box-time">{selectedEta.scheduledArrival || selectedEta.scheduledDeparture || '--'}</div>
                  <div className="muted">Day {selectedEta.scheduledDayOffset + 1} &middot; PF {selectedEta.platformNumber}</div>
                </div>
                <div className="eta-box predicted">
                  <div className="eta-box-label">Predicted Arrival</div>
                  <div className="eta-box-time" style={{ color: 'var(--primary)' }}>
                    {selectedEta.predictedArrival || selectedEta.predictedDeparture || '--'}
                  </div>
                  <div style={{ fontWeight: 700, color: selectedEta.delayMinutes > 0 ? 'var(--warning)' : 'var(--success)' }}>
                    {selectedEta.delayMinutes > 0 ? `Delayed by +${selectedEta.delayMinutes} min` : 'On Time'}
                  </div>
                </div>
              </div>

              <div style={{ marginTop: '0.9rem', fontSize: '0.9rem' }} className="muted">
                Remaining Distance: <strong>{selectedEta.remainingDistanceKm} km</strong> &middot;{' '}
                Effective Speed: <strong>{selectedEta.effectiveSpeedKmph} km/h</strong> &middot;{' '}
                Predictor: <span className="mono">{selectedEta.predictorModel}</span>
              </div>
            </>
          ) : (
            <div className="banner banner-warning">
              {selectedEta?.reason || 'ETA not available for this station.'}
            </div>
          )}

          <div style={{ marginTop: '1rem' }}>
            <Link to={`/eta/${train?.id}`} className="btn btn-secondary btn-sm">
              Open Full Station ETA Comparison
            </Link>
          </div>
        </div>
      </div>

      {/* Route Timeline */}
      <div className="card">
        <h2 style={{ marginTop: 0 }}>Route Timeline (Scheduled vs Expected Times)</h2>
        <div className="timeline">
          {timeline?.map((stop) => (
            <div key={stop.station_id} className={`timeline-item ${stop.timelineState}`}>
              <span className="timeline-dot" />
              <div className="flex-between">
                <div>
                  <strong style={{ fontSize: '1.02rem' }}>{stop.name} ({stop.code})</strong>{' '}
                  <span className="muted">&middot; Stop #{stop.stop_order} &middot; {stop.distance_from_source_km} km &middot; PF {stop.platform_number}</span>
                </div>
                <span className={`pill ${stop.timelineState === 'passed' ? 'pill-success' : stop.timelineState === 'current' ? 'pill-warning' : stop.timelineState === 'next' ? 'pill-info' : 'pill-neutral'}`}>
                  {stop.timelineState === 'passed' ? 'PASSED' : stop.timelineState === 'current' ? 'AT STATION' : stop.timelineState === 'next' ? 'NEXT STOP' : stop.timelineState.toUpperCase()}
                </span>
              </div>
              <div className="flex-row" style={{ marginTop: '0.35rem', fontSize: '0.9rem' }}>
                <span>Scheduled: <strong className="mono">{stop.scheduled_arrival || 'Origin'} / {stop.scheduled_departure || 'End'}</strong></span>
                {stop.prediction?.available && (
                  <span style={{ color: 'var(--primary)' }}>
                    Expected: <strong className="mono">{stop.prediction.predictedArrival || 'Origin'} / {stop.prediction.predictedDeparture || 'End'}</strong>
                    {stop.prediction.delayMinutes > 0 && ` (+${stop.prediction.delayMinutes}m)`}
                  </span>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
