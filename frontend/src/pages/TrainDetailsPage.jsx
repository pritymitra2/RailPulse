import React, { useEffect, useState } from 'react';
import { useParams, Link } from 'react-router-dom';
import { Star, Navigation, Clock, Bell, AlertTriangle } from 'lucide-react';
import { apiRequest, formatLastUpdated } from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { StatusBadge } from '../components/StatusBadge';

export function TrainDetailsPage() {
  const { trainId } = useParams();
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [favMsg, setFavMsg] = useState('');

  useEffect(() => {
    setLoading(true);
    apiRequest(`/trains/${trainId}`)
      .then(setData)
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [trainId]);

  const handleAddFavorite = async () => {
    setFavMsg('');
    try {
      await apiRequest(`/passenger/favorites/${trainId}`, { method: 'POST' });
      setFavMsg('Added to your favourite trains!');
    } catch (err) {
      setFavMsg(err.message);
    }
  };

  if (loading) return <div className="card">Loading train details...</div>;
  if (error) return <div className="banner banner-danger">{error}</div>;
  if (!data?.train) return null;

  const { train, timeline } = data;

  return (
    <div>
      <div className="card" style={{ marginBottom: '1rem' }}>
        <div className="flex-between" style={{ marginBottom: '0.5rem' }}>
          <div>
            <span className="mono" style={{ fontWeight: 800, color: 'var(--primary)', fontSize: '1.2rem', marginRight: 8 }}>
              #{train.train_number}
            </span>
            <h1 style={{ display: 'inline', fontSize: '1.5rem', margin: 0 }}>{train.train_name}</h1>
          </div>
          <StatusBadge status={train.running_status} delayMinutes={train.delay_minutes} isStale={train.is_stale} />
        </div>

        <p className="muted" style={{ margin: '0.35rem 0 0.9rem' }}>
          {train.source_name} ({train.source_code}) → {train.destination_name} ({train.destination_code}) &middot;{' '}
          {train.train_type} &middot; Runs: {train.runs_on} &middot; Total Distance: {train.total_distance_km} km
        </p>

        {train.running_status === 'Cancelled' && (
          <div className="banner banner-danger">
            <AlertTriangle size={20} />
            <div>This train is marked <strong>Cancelled</strong>. Live ETA predictions are disabled to prevent misleading estimates.</div>
          </div>
        )}

        <div className="flex-between">
          <span className="muted" style={{ fontSize: '0.88rem' }}>
            Last updated at: <strong>{formatLastUpdated(train.last_updated_at)}</strong>
          </span>
          <div className="flex-row">
            {user && (
              <button type="button" className="btn btn-secondary btn-sm" onClick={handleAddFavorite}>
                <Star size={16} /> Add to Favourites
              </button>
            )}
            <Link to={`/eta/${train.id}`} className="btn btn-secondary btn-sm">
              <Clock size={16} /> Check Station ETA
            </Link>
            <Link to={`/notifications?trainId=${train.id}`} className="btn btn-secondary btn-sm">
              <Bell size={16} /> Set Alert
            </Link>
            <Link to={`/tracking/${train.id}`} className="btn btn-primary btn-sm">
              <Navigation size={16} /> Open Live Tracking Map
            </Link>
          </div>
        </div>
        {favMsg && <div className="banner banner-success" style={{ marginTop: '0.75rem', marginBottom: 0 }}>{favMsg}</div>}
      </div>

      <div className="card">
        <h2 style={{ marginTop: 0 }}>Complete Route &amp; Schedule</h2>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>#</th>
                <th>Station</th>
                <th>Distance</th>
                <th>Platform</th>
                <th>Scheduled Arr</th>
                <th>Predicted Arr</th>
                <th>Scheduled Dep</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {timeline.map((stop) => (
                <tr key={stop.station_id}>
                  <td>{stop.stop_order}</td>
                  <td>
                    <strong>{stop.name}</strong> <span className="mono muted">({stop.code})</span>
                  </td>
                  <td className="mono">{stop.distance_from_source_km} km</td>
                  <td>PF {stop.platform_number}</td>
                  <td className="mono">{stop.scheduled_arrival || 'Origin'}</td>
                  <td className="mono" style={{ fontWeight: 700, color: 'var(--primary)' }}>
                    {stop.prediction?.available ? (stop.prediction.predictedArrival || 'Origin') : '--'}
                  </td>
                  <td className="mono">{stop.scheduled_departure || 'Terminus'}</td>
                  <td>
                    <span className={`pill ${stop.timelineState === 'passed' ? 'pill-success' : stop.timelineState === 'current' ? 'pill-warning' : stop.timelineState === 'next' ? 'pill-info' : 'pill-neutral'}`}>
                      {stop.timelineState.toUpperCase()}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
