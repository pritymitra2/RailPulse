import React, { useEffect, useState } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { Clock, AlertTriangle, Navigation } from 'lucide-react';
import { apiRequest, formatLastUpdated } from '../utils/api';
import { StatusBadge } from '../components/StatusBadge';

export function StationEtaPage() {
  const { trainId } = useParams();
  const navigate = useNavigate();

  const [trains, setTrains] = useState([]);
  const [selectedTrainId, setSelectedTrainId] = useState(trainId || '');
  const [stops, setStops] = useState([]);
  const [selectedStationId, setSelectedStationId] = useState('');
  const [etaResult, setEtaResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest('/trains')
      .then((res) => {
        const list = res.trains || [];
        setTrains(list);
        if (!trainId && list.length > 0) {
          setSelectedTrainId(String(list[0].id));
        }
      })
      .catch((err) => setError(err.message));
  }, [trainId]);

  useEffect(() => {
    if (trainId) setSelectedTrainId(String(trainId));
  }, [trainId]);

  useEffect(() => {
    if (!selectedTrainId) return;
    setLoading(true);
    setError('');
    apiRequest(`/trains/${selectedTrainId}`)
      .then((res) => {
        const list = res.stops || [];
        setStops(list);
        const defaultStop = list[list.length - 1];
        if (defaultStop) {
          setSelectedStationId(String(defaultStop.station_id));
        }
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [selectedTrainId]);

  useEffect(() => {
    if (!selectedTrainId || !selectedStationId) return;
    setLoading(true);
    apiRequest(`/trains/${selectedTrainId}/eta?stationId=${selectedStationId}`)
      .then((res) => {
        setEtaResult(res);
        setError('');
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [selectedTrainId, selectedStationId]);

  const pred = etaResult?.prediction;
  const train = etaResult?.train;

  return (
    <div>
      <h1 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
        <Clock size={26} /> Station Arrival Time Prediction (ETA)
      </h1>
      <p className="muted">Compare Scheduled Arrival vs Predicted Arrival side by side for any station on a train's route.</p>

      <div className="card" style={{ marginBottom: '1rem' }}>
        <div className="grid grid-2">
          <div className="form-group" style={{ marginBottom: 0 }}>
            <label htmlFor="eta-train-pick">Select Train</label>
            <select
              id="eta-train-pick"
              value={selectedTrainId}
              onChange={(e) => {
                setSelectedTrainId(e.target.value);
                navigate(`/eta/${e.target.value}`);
              }}
            >
              {trains.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.train_number} — {t.train_name}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group" style={{ marginBottom: 0 }}>
            <label htmlFor="eta-stop-pick">Select Station</label>
            <select
              id="eta-stop-pick"
              value={selectedStationId}
              onChange={(e) => setSelectedStationId(e.target.value)}
            >
              {stops.map((s) => (
                <option key={s.station_id} value={s.station_id}>
                  #{s.stop_order} {s.name} ({s.code}) — {s.distance_from_source_km} km
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {error && (
        <div className="banner banner-danger">
          <AlertTriangle size={20} /> {error}
        </div>
      )}

      {loading && <div className="card">Calculating predicted arrival time...</div>}

      {!loading && pred && train && (
        <div className="card">
          <div className="flex-between" style={{ marginBottom: '0.8rem' }}>
            <div>
              <h2 style={{ margin: 0 }}>
                {pred.stationName || stops.find((s) => String(s.station_id) === String(selectedStationId))?.name}
              </h2>
              <span className="muted">
                Train #{train.train_number} {train.train_name} &middot; Last updated: {formatLastUpdated(train.last_updated_at)}
              </span>
            </div>
            <StatusBadge status={train.running_status} delayMinutes={train.delay_minutes} isStale={pred.isStale} />
          </div>

          {!pred.available ? (
            <div className="banner banner-danger">
              <AlertTriangle size={20} />
              <div>{pred.reason}</div>
            </div>
          ) : (
            <>
              {pred.isStale && (
                <div className="banner banner-warning">
                  <AlertTriangle size={20} />
                  <div><strong>Not live:</strong> Tracking feed has not refreshed recently. Prediction is based on last known telemetry.</div>
                </div>
              )}

              <div className="eta-compare" style={{ marginBottom: '1rem' }}>
                <div className="eta-box">
                  <div className="eta-box-label">Scheduled Arrival / Departure</div>
                  <div className="eta-box-time">
                    {pred.scheduledArrival || '--'}
                    {pred.scheduledDeparture && <span style={{ fontSize: '1.1rem', color: 'var(--text-muted)' }}> / {pred.scheduledDeparture}</span>}
                  </div>
                  <div className="muted">Official Timetable &middot; Platform {pred.platformNumber}</div>
                </div>

                <div className="eta-box predicted">
                  <div className="eta-box-label">Predicted Arrival / Departure</div>
                  <div className="eta-box-time" style={{ color: 'var(--primary)' }}>
                    {pred.predictedArrival || '--'}
                    {pred.predictedDeparture && <span style={{ fontSize: '1.1rem' }}> / {pred.predictedDeparture}</span>}
                  </div>
                  <div style={{ fontWeight: 700, color: pred.delayMinutes > 0 ? 'var(--warning)' : 'var(--success)' }}>
                    {pred.delayMinutes > 0 ? `Delay: +${pred.delayMinutes} minutes` : 'On Time (0 min delay)'}
                  </div>
                </div>
              </div>

              <div className="grid grid-4" style={{ marginBottom: '1rem' }}>
                <div className="card" style={{ background: 'var(--surface-alt)' }}>
                  <div className="eta-box-label">Distance Remaining</div>
                  <strong style={{ fontSize: '1.2rem' }} className="mono">{pred.remainingDistanceKm} km</strong>
                </div>
                <div className="card" style={{ background: 'var(--surface-alt)' }}>
                  <div className="eta-box-label">Effective Speed</div>
                  <strong style={{ fontSize: '1.2rem' }} className="mono">{pred.effectiveSpeedKmph} km/h</strong>
                </div>
                <div className="card" style={{ background: 'var(--surface-alt)' }}>
                  <div className="eta-box-label">Est. Travel Time</div>
                  <strong style={{ fontSize: '1.2rem' }} className="mono">{pred.estimatedTravelMinutes} min</strong>
                </div>
                <div className="card" style={{ background: 'var(--surface-alt)' }}>
                  <div className="eta-box-label">Upcoming Halts</div>
                  <strong style={{ fontSize: '1.2rem' }} className="mono">
                    {pred.factors?.intermediateStopsCount || 0} ({pred.upcomingHaltMinutes}m)
                  </strong>
                </div>
              </div>

              <div className="flex-between">
                <span className="muted" style={{ fontSize: '0.85rem' }}>
                  Prediction Engine: <span className="mono">{pred.predictorModel}</span>
                </span>
                <Link to={`/tracking/${train.id}`} className="btn btn-primary btn-sm">
                  <Navigation size={15} /> View Live Map
                </Link>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
