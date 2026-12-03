import React, { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, Clock, Navigation, Radio, AlertTriangle } from 'lucide-react';
import { apiRequest, formatLastUpdated } from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { getStrings } from '../utils/i18n';
import { TrainSearchBar } from '../components/TrainSearchBar';
import { StatusBadge } from '../components/StatusBadge';

const QUICK_ROUTES = [
  { label: 'Howrah → New Delhi', source: 'HWH', destination: 'NDLS' },
  { label: 'Mumbai → New Delhi', source: 'CSMT', destination: 'NDLS' },
  { label: 'Bengaluru → New Delhi', source: 'SBC', destination: 'NDLS' },
  { label: 'Howrah → Chennai', source: 'HWH', destination: 'MAS' }
];

export function HomePage() {
  const { language } = useAuth();
  const t = getStrings(language);
  const navigate = useNavigate();

  const [trains, setTrains] = useState([]);
  const [health, setHealth] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const [trainData, healthData] = await Promise.all([
          apiRequest('/trains'),
          apiRequest('/health')
        ]);
        if (!active) return;
        setTrains(trainData.trains || []);
        setHealth(healthData);
      } catch (err) {
        if (!active) return;
        setError(err.message);
      } finally {
        if (active) setLoading(false);
      }
    }
    load();
    return () => {
      active = false;
    };
  }, []);

  const featured = trains.slice(0, 6);

  return (
    <div className="student-home">
      <section className="hero">
        <h1>{t.heroTitle}</h1>
        <p>{t.heroSubtitle}</p>

        <TrainSearchBar />

        <div className="flex-row" style={{ marginTop: '1rem' }}>
          <span style={{ fontSize: '0.88rem', color: '#dbeafe', fontWeight: 600 }}>Popular Corridors:</span>
          {QUICK_ROUTES.map((r) => (
            <button
              key={r.label}
              type="button"
              className="btn btn-ghost-light"
              onClick={() => navigate(`/search?source=${r.source}&destination=${r.destination}`)}
            >
              {r.label}
            </button>
          ))}
        </div>
      </section>

      {health && health.status !== 'ok' && (
        <div className="banner banner-warning">
          <AlertTriangle size={20} />
          <div>
            <strong>Data Source Notice:</strong> Live data feed is currently degraded (
            {health.simulation?.dataSource?.lastError || 'Reconnecting'}). Cached timestamps are labeled accordingly.
          </div>
        </div>
      )}

      {error && (
        <div className="banner banner-danger">
          <AlertTriangle size={20} />
          <div>{error}</div>
        </div>
      )}

      <div className="grid grid-3" style={{ marginBottom: '1.5rem' }}>
        <div className="card">
          <h3><Navigation size={18} style={{ verticalAlign: 'middle' }} /> Live Map Tracking</h3>
          <p className="muted">Watch train movement on OpenStreetMap with auto-refreshing coordinates, current, previous, and next station.</p>
        </div>
        <div className="card">
          <h3><Clock size={18} style={{ verticalAlign: 'middle' }} /> Scheduled vs Predicted ETA</h3>
          <p className="muted">See side-by-side scheduled vs predicted arrival times calculated from live speed, distance, and route delays.</p>
        </div>
        <div className="card">
          <h3><Radio size={18} style={{ verticalAlign: 'middle' }} /> Smart Passenger Alerts</h3>
          <p className="muted">Subscribe to delay, approaching-station, and arrival notifications with delivery status tracking.</p>
        </div>
      </div>

      <div className="flex-between" style={{ marginBottom: '0.85rem' }}>
        <h2 style={{ margin: 0 }}>Featured Active Trains</h2>
        <Link to="/search" className="btn btn-secondary btn-sm">
          View All {trains.length} Trains <ArrowRight size={16} />
        </Link>
      </div>

      {loading ? (
        <div className="card">Loading live railway schedules...</div>
      ) : (
        <div className="grid grid-2">
          {featured.map((tr) => (
            <div key={tr.id} className="card">
              <div className="flex-between" style={{ marginBottom: '0.45rem' }}>
                <span className="mono" style={{ fontWeight: 800, fontSize: '1.08rem', color: 'var(--primary)' }}>
                  #{tr.train_number}
                </span>
                <StatusBadge
                  status={tr.running_status}
                  delayMinutes={tr.delay_minutes}
                  isStale={tr.is_stale}
                />
              </div>
              <h3 style={{ margin: '0 0 0.35rem', fontSize: '1.08rem' }}>{tr.train_name}</h3>
              <p className="muted" style={{ margin: '0 0 0.7rem' }}>
                {tr.source_name} ({tr.source_code}) → {tr.destination_name} ({tr.destination_code})
              </p>
              <div className="flex-between" style={{ fontSize: '0.86rem', marginBottom: '0.75rem' }}>
                <span>Dep: <strong className="mono">{tr.scheduled_departure || '--'}</strong></span>
                <span>Arr: <strong className="mono">{tr.scheduled_arrival || '--'}</strong></span>
                <span>Speed: <strong>{tr.current_speed_kmph || 0} km/h</strong></span>
              </div>
              <div className="flex-between">
                <span className="muted" style={{ fontSize: '0.8rem' }}>
                  {t.lastUpdated}: {formatLastUpdated(tr.last_updated_at)}
                </span>
                <div className="flex-row">
                  <Link to={`/trains/${tr.id}`} className="btn btn-secondary btn-sm">Details</Link>
                  <Link to={`/tracking/${tr.id}`} className="btn btn-primary btn-sm">Track Live</Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
