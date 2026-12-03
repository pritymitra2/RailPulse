import React, { useState, useEffect } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Filter, AlertTriangle } from 'lucide-react';
import { apiRequest, formatLastUpdated } from '../utils/api';
import { TrainSearchBar } from '../components/TrainSearchBar';
import { StatusBadge } from '../components/StatusBadge';

export function SearchResultsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const q = searchParams.get('q') || '';
  const source = searchParams.get('source') || '';
  const destination = searchParams.get('destination') || '';
  const station = searchParams.get('station') || '';

  const [srcInput, setSrcInput] = useState(source);
  const [dstInput, setDstInput] = useState(destination);
  const [trains, setTrains] = useState([]);
  const [stations, setStations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    apiRequest('/trains/stations')
      .then((res) => setStations(res.stations || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');
    const params = new URLSearchParams();
    if (q) params.set('q', q);
    if (source) params.set('source', source);
    if (destination) params.set('destination', destination);
    if (station) params.set('station', station);

    apiRequest(`/trains?${params.toString()}`)
      .then((res) => {
        if (!active) return;
        setTrains(res.trains || []);
      })
      .catch((err) => {
        if (!active) return;
        setError(err.message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [q, source, destination, station]);

  const applyRouteFilter = (e) => {
    e.preventDefault();
    const next = {};
    if (q) next.q = q;
    if (srcInput.trim()) next.source = srcInput.trim();
    if (dstInput.trim()) next.destination = dstInput.trim();
    setSearchParams(next);
  };

  return (
    <div>
      <h1 style={{ marginTop: 0 }}>Search Trains</h1>

      <div className="card" style={{ marginBottom: '1rem' }}>
        <TrainSearchBar
          initialQuery={q}
          onSearchSubmit={(val) => {
            const next = {};
            if (val) next.q = val;
            setSearchParams(next);
          }}
        />

        <form onSubmit={applyRouteFilter} className="grid grid-3" style={{ marginTop: '1rem', alignItems: 'end' }}>
          <div>
            <label htmlFor="src-filter">From Station (Name/Code)</label>
            <input
              id="src-filter"
              list="stations-datalist"
              value={srcInput}
              onChange={(e) => setSrcInput(e.target.value)}
              placeholder="e.g. HWH or Howrah"
            />
          </div>
          <div>
            <label htmlFor="dst-filter">To Station (Name/Code)</label>
            <input
              id="dst-filter"
              list="stations-datalist"
              value={dstInput}
              onChange={(e) => setDstInput(e.target.value)}
              placeholder="e.g. NDLS or New Delhi"
            />
          </div>
          <div className="flex-row">
            <button type="submit" className="btn btn-primary">
              <Filter size={16} /> Filter Route
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              onClick={() => {
                setSrcInput('');
                setDstInput('');
                setSearchParams({});
              }}
            >
              Reset
            </button>
          </div>
        </form>

        <datalist id="stations-datalist">
          {stations.map((s) => (
            <option key={s.id} value={s.code}>{s.name} ({s.city})</option>
          ))}
        </datalist>
      </div>

      {error && (
        <div className="banner banner-danger">
          <AlertTriangle size={20} /> {error}
        </div>
      )}

      <div className="flex-between" style={{ marginBottom: '0.75rem' }}>
        <strong>{loading ? 'Searching...' : `${trains.length} train(s) found`}</strong>
      </div>

      {!loading && trains.length === 0 ? (
        <div className="card">
          <p style={{ margin: 0 }}>No trains matched your search criteria. Try searching by train number (e.g. 12301) or station code (e.g. HWH, NDLS, CSMT).</p>
        </div>
      ) : (
        <div className="grid" style={{ gap: '0.9rem' }}>
          {trains.map((tr) => (
            <div key={tr.id} className="card">
              <div className="flex-between" style={{ marginBottom: '0.45rem' }}>
                <div>
                  <span className="mono" style={{ fontWeight: 800, color: 'var(--primary)', fontSize: '1.1rem', marginRight: 10 }}>
                    {tr.train_number}
                  </span>
                  <strong style={{ fontSize: '1.1rem' }}>{tr.train_name}</strong>
                  <span className="pill pill-neutral" style={{ marginLeft: 8 }}>{tr.train_type}</span>
                </div>
                <StatusBadge status={tr.running_status} delayMinutes={tr.delay_minutes} isStale={tr.is_stale} />
              </div>

              <div className="grid grid-4" style={{ margin: '0.65rem 0', fontSize: '0.92rem' }}>
                <div>
                  <span className="muted">Source</span><br />
                  <strong>{tr.source_name} ({tr.source_code})</strong>
                </div>
                <div>
                  <span className="muted">Destination</span><br />
                  <strong>{tr.destination_name} ({tr.destination_code})</strong>
                </div>
                <div>
                  <span className="muted">Scheduled Dep / Arr</span><br />
                  <strong className="mono">{tr.scheduled_departure || '--'} → {tr.scheduled_arrival || '--'}</strong>
                </div>
                <div>
                  <span className="muted">Current / Next Station</span><br />
                  <strong>{tr.current_station_name || tr.next_station_name || 'Terminus'}</strong>
                </div>
              </div>

              <div className="flex-between">
                <span className="muted" style={{ fontSize: '0.82rem' }}>
                  Last updated at: {formatLastUpdated(tr.last_updated_at)} &middot; Runs: {tr.runs_on}
                </span>
                <div className="flex-row">
                  <Link to={`/trains/${tr.id}`} className="btn btn-secondary btn-sm">Details &amp; Schedule</Link>
                  <Link to={`/eta/${tr.id}`} className="btn btn-secondary btn-sm">Station ETA</Link>
                  <Link to={`/tracking/${tr.id}`} className="btn btn-primary btn-sm">Live Map</Link>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
