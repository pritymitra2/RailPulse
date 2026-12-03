import React, { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Star, Search, Bell, MapPin, Trash2, CheckCircle2 } from 'lucide-react';
import { apiRequest, formatLastUpdated } from '../utils/api';
import { useAuth } from '../context/AuthContext';
import { StatusBadge } from '../components/StatusBadge';
import { TrainSearchBar } from '../components/TrainSearchBar';

export function DashboardPage() {
  const { user, refreshUnreadCount } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [prefLocation, setPrefLocation] = useState(user?.preferred_location || '');
  const [prefSaved, setPrefSaved] = useState('');

  const loadDashboard = useCallback(async () => {
    try {
      const res = await apiRequest('/passenger/dashboard');
      setData(res);
      await refreshUnreadCount();
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [refreshUnreadCount]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const removeFavorite = async (trainId) => {
    try {
      await apiRequest(`/passenger/favorites/${trainId}`, { method: 'DELETE' });
      loadDashboard();
    } catch (err) {
      setError(err.message);
    }
  };

  const savePreferredLocation = async (e) => {
    e.preventDefault();
    setPrefSaved('');
    try {
      await apiRequest('/auth/preferences', {
        method: 'PUT',
        body: JSON.stringify({ preferred_location: prefLocation })
      });
      setPrefSaved('Preferred station/location updated.');
    } catch (err) {
      setError(err.message);
    }
  };

  if (loading) return <div className="card">Loading your passenger dashboard...</div>;

  return (
    <div>
      <div className="flex-between" style={{ marginBottom: '1rem' }}>
        <div>
          <h1 style={{ margin: 0 }}>Welcome, {user?.name}</h1>
          <p className="muted" style={{ margin: 0 }}>
            Preferred Location: <strong>{user?.preferred_location || 'Not set'}</strong> &middot; Role: {user?.role}
          </p>
        </div>
        <Link to="/notifications" className="btn btn-primary btn-sm">
          <Bell size={16} /> Notification Center ({data?.unreadCount || 0} unread)
        </Link>
      </div>

      {error && <div className="banner banner-danger">{error}</div>}

      <div className="card" style={{ marginBottom: '1.25rem' }}>
        <h3 style={{ marginTop: 0 }}>Quick Train Lookup</h3>
        <TrainSearchBar />
      </div>

      <div className="grid grid-2">
        <div className="card">
          <h2 style={{ marginTop: 0, fontSize: '1.15rem', display: 'flex', alignItems: 'center', gap: 8 }}>
            <Star size={19} color="#ea580c" /> Favourite Trains ({data?.favoriteTrains?.length || 0})
          </h2>
          {!data?.favoriteTrains?.length ? (
            <p className="muted">No favourite trains yet. Open any train details page and click "Add to Favourites".</p>
          ) : (
            <div className="grid" style={{ gap: '0.75rem' }}>
              {data.favoriteTrains.map((tr) => (
                <div key={tr.id} style={{ border: '1px solid var(--border)', borderRadius: 10, padding: '0.8rem' }}>
                  <div className="flex-between">
                    <Link to={`/tracking/${tr.id}`} style={{ fontWeight: 700 }}>
                      <span className="mono">{tr.train_number}</span> — {tr.train_name}
                    </Link>
                    <StatusBadge status={tr.running_status} delayMinutes={tr.delay_minutes} isStale={tr.is_stale} />
                  </div>
                  <div className="muted" style={{ fontSize: '0.84rem', margin: '0.35rem 0' }}>
                    {tr.source_code} → {tr.destination_code} &middot; Updated {formatLastUpdated(tr.last_updated_at)}
                  </div>
                  <div className="flex-between">
                    <div className="flex-row">
                      <Link to={`/tracking/${tr.id}`} className="btn btn-primary btn-sm">Live Map</Link>
                      <Link to={`/eta/${tr.id}`} className="btn btn-secondary btn-sm">Check ETA</Link>
                    </div>
                    <button
                      type="button"
                      className="btn btn-secondary btn-sm"
                      onClick={() => removeFavorite(tr.id)}
                      title="Remove from favourites"
                    >
                      <Trash2 size={15} />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="grid" style={{ gap: '1rem', alignContent: 'start' }}>
          <div className="card">
            <h2 style={{ marginTop: 0, fontSize: '1.15rem', display: 'flex', alignItems: 'center', gap: 8 }}>
              <Search size={18} /> Recent Searches
            </h2>
            {!data?.recentSearches?.length ? (
              <p className="muted">Your recent searches will appear here.</p>
            ) : (
              <div className="flex-row">
                {data.recentSearches.map((item) => (
                  <Link
                    key={item.id}
                    to={`/search?q=${encodeURIComponent(item.query)}`}
                    className="pill pill-info"
                    style={{ padding: '0.4rem 0.8rem' }}
                  >
                    {item.query}
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div className="card">
            <h2 style={{ marginTop: 0, fontSize: '1.15rem', display: 'flex', alignItems: 'center', gap: 8 }}>
              <Bell size={18} /> Latest Alerts
            </h2>
            {!data?.notifications?.length ? (
              <p className="muted">No active alerts yet. Subscribe on any train tracking page.</p>
            ) : (
              <div className="grid" style={{ gap: '0.6rem' }}>
                {data.notifications.slice(0, 4).map((n) => (
                  <div key={n.id} style={{ padding: '0.65rem', borderRadius: 8, background: n.is_read ? 'var(--surface-alt)' : '#eff6ff', border: '1px solid var(--border)' }}>
                    <div className="flex-between">
                      <strong style={{ fontSize: '0.9rem' }}>{n.title}</strong>
                      <span className={`pill ${n.delivery_status === 'Sent' ? 'pill-success' : n.delivery_status === 'Failed' ? 'pill-danger' : 'pill-warning'}`}>
                        {n.delivery_status}
                      </span>
                    </div>
                    <div className="muted" style={{ fontSize: '0.84rem' }}>{n.message}</div>
                  </div>
                ))}
              </div>
            )}
            <Link to="/notifications" className="btn btn-secondary btn-sm" style={{ marginTop: '0.75rem' }}>
              Manage All Alerts
            </Link>
          </div>

          <div className="card">
            <h3 style={{ marginTop: 0, fontSize: '1rem', display: 'flex', alignItems: 'center', gap: 6 }}>
              <MapPin size={17} /> Personalized Preferences (Preview)
            </h3>
            <form onSubmit={savePreferredLocation} className="flex-row">
              <input
                value={prefLocation}
                onChange={(e) => setPrefLocation(e.target.value)}
                placeholder="Preferred city or station"
                style={{ flex: '1 1 180px' }}
              />
              <button type="submit" className="btn btn-secondary btn-sm">Save</button>
            </form>
            {prefSaved && (
              <p style={{ color: 'var(--success)', fontSize: '0.85rem', margin: '0.5rem 0 0', display: 'flex', alignItems: 'center', gap: 5 }}>
                <CheckCircle2 size={15} /> {prefSaved}
              </p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
