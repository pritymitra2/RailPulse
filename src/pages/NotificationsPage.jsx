import React, { useEffect, useState, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Bell, CheckCheck, Trash2, CheckCircle2, AlertTriangle } from 'lucide-react';
import { apiRequest, formatLastUpdated } from '../utils/api';
import { useAuth } from '../context/AuthContext';

export function NotificationsPage() {
  const [searchParams] = useSearchParams();
  const initialTrainId = searchParams.get('trainId') || '';
  const { refreshUnreadCount } = useAuth();

  const [trains, setTrains] = useState([]);
  const [stops, setStops] = useState([]);
  const [trainId, setTrainId] = useState(initialTrainId);
  const [stationId, setStationId] = useState('');
  const [alertType, setAlertType] = useState('approaching_station');
  const [thresholdMinutes, setThresholdMinutes] = useState(10);

  const [items, setItems] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [confirmation, setConfirmation] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadNotifications = useCallback(async () => {
    try {
      const res = await apiRequest('/notifications');
      setItems(res.items || []);
      setUnreadCount(res.unreadCount || 0);
      await refreshUnreadCount();
    } catch (err) {
      setError(err.message);
    }
  }, [refreshUnreadCount]);

  useEffect(() => {
    loadNotifications();
    apiRequest('/trains')
      .then((res) => {
        const list = res.trains || [];
        setTrains(list);
        if (!initialTrainId && list.length > 0) {
          setTrainId(String(list[0].id));
        }
      })
      .catch(() => {});
  }, [initialTrainId, loadNotifications]);

  useEffect(() => {
    if (!trainId) return;
    apiRequest(`/trains/${trainId}`)
      .then((res) => {
        const list = res.stops || [];
        setStops(list);
        if (list.length > 0) setStationId(String(list[list.length - 1].station_id));
      })
      .catch(() => {});
  }, [trainId]);

  const handleSubscribe = async (e) => {
    e.preventDefault();
    setConfirmation('');
    setError('');
    setSubmitting(true);
    try {
      const res = await apiRequest('/notifications/subscribe', {
        method: 'POST',
        body: JSON.stringify({
          trainId: Number(trainId),
          stationId: stationId ? Number(stationId) : null,
          alertType,
          thresholdMinutes: Number(thresholdMinutes)
        })
      });
      setConfirmation(`${res.message} Delivery status: ${res.notification?.delivery_status}.`);
      await loadNotifications();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  const markRead = async (id) => {
    await apiRequest(`/notifications/${id}/read`, { method: 'PATCH' });
    loadNotifications();
  };

  const markAllRead = async () => {
    await apiRequest('/notifications/read-all', { method: 'PATCH' });
    loadNotifications();
  };

  const removeAlert = async (id) => {
    await apiRequest(`/notifications/${id}`, { method: 'DELETE' });
    loadNotifications();
  };

  return (
    <div>
      <div className="flex-between" style={{ marginBottom: '1rem' }}>
        <div>
          <h1 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
            <Bell size={24} /> Alerts &amp; Notification Center
          </h1>
          <p className="muted" style={{ margin: 0 }}>
            Unread Alerts: <strong>{unreadCount}</strong>
          </p>
        </div>
        {unreadCount > 0 && (
          <button type="button" className="btn btn-secondary btn-sm" onClick={markAllRead}>
            <CheckCheck size={16} /> Mark All as Read
          </button>
        )}
      </div>

      {confirmation && (
        <div className="banner banner-success">
          <CheckCircle2 size={20} /> {confirmation}
        </div>
      )}
      {error && (
        <div className="banner banner-danger">
          <AlertTriangle size={20} /> {error}
        </div>
      )}

      <div className="grid grid-2" style={{ alignItems: 'start' }}>
        <div className="card">
          <h2 style={{ marginTop: 0, fontSize: '1.15rem' }}>Subscribe to Train Alert</h2>
          <form onSubmit={handleSubscribe}>
            <div className="form-group">
              <label htmlFor="alert-train">Select Train</label>
              <select id="alert-train" value={trainId} onChange={(e) => setTrainId(e.target.value)}>
                {trains.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.train_number} — {t.train_name}
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="alert-station">Select Station</label>
              <select id="alert-station" value={stationId} onChange={(e) => setStationId(e.target.value)}>
                {stops.map((s) => (
                  <option key={s.station_id} value={s.station_id}>
                    #{s.stop_order} {s.name} ({s.code})
                  </option>
                ))}
              </select>
            </div>

            <div className="form-group">
              <label htmlFor="alert-type">Alert Condition</label>
              <select id="alert-type" value={alertType} onChange={(e) => setAlertType(e.target.value)}>
                <option value="approaching_station">Train Approaching Selected Station</option>
                <option value="reached_station">Train Reached Selected Station</option>
                <option value="train_delayed">Train Delayed</option>
                <option value="platform_change">Platform Change Alert (Beta Stub)</option>
                <option value="cancellation">Cancellation Alert (Beta Stub)</option>
              </select>
            </div>

            {alertType === 'train_delayed' && (
              <div className="form-group">
                <label htmlFor="alert-thresh">Minimum Delay Threshold (Minutes)</label>
                <input
                  id="alert-thresh"
                  type="number"
                  min={1}
                  max={240}
                  value={thresholdMinutes}
                  onChange={(e) => setThresholdMinutes(e.target.value)}
                />
              </div>
            )}

            <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={submitting}>
              {submitting ? 'Creating Alert...' : 'Create Alert Subscription'}
            </button>
          </form>
        </div>

        <div className="card">
          <h2 style={{ marginTop: 0, fontSize: '1.15rem' }}>Your Notifications ({items.length})</h2>
          {items.length === 0 ? (
            <p className="muted">No alerts subscribed yet. Use the form to set up a train alert.</p>
          ) : (
            <div className="grid" style={{ gap: '0.75rem' }}>
              {items.map((n) => (
                <div
                  key={n.id}
                  style={{
                    border: '1px solid var(--border)',
                    borderRadius: 10,
                    padding: '0.85rem',
                    background: n.is_read ? '#ffffff' : '#eff6ff'
                  }}
                >
                  <div className="flex-between" style={{ marginBottom: '0.3rem' }}>
                    <strong style={{ fontSize: '0.95rem' }}>{n.title}</strong>
                    <span
                      className={`pill ${
                        n.delivery_status === 'Sent'
                          ? 'pill-success'
                          : n.delivery_status === 'Failed'
                          ? 'pill-danger'
                          : 'pill-warning'
                      }`}
                    >
                      {n.delivery_status}
                    </span>
                  </div>
                  <p style={{ margin: '0.25rem 0 0.5rem', fontSize: '0.9rem' }}>{n.message}</p>
                  <div className="flex-between">
                    <span className="muted" style={{ fontSize: '0.8rem' }}>
                      {n.triggered_at ? `Triggered: ${formatLastUpdated(n.triggered_at)}` : `Created: ${formatLastUpdated(n.created_at)}`}
                    </span>
                    <div className="flex-row">
                      {!n.is_read && (
                        <button type="button" className="btn btn-secondary btn-sm" onClick={() => markRead(n.id)}>
                          Mark Read
                        </button>
                      )}
                      <button type="button" className="btn btn-secondary btn-sm" onClick={() => removeAlert(n.id)} title="Delete alert">
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
