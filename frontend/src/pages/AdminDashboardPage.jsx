import React, { useEffect, useState, useCallback } from 'react';
import { ShieldCheck, Plus, Trash2, Edit3, RefreshCw, Star, AlertTriangle, CheckCircle2, WifiOff, Wifi } from 'lucide-react';
import { apiRequest, formatLastUpdated } from '../utils/api';
import { StatusBadge } from '../components/StatusBadge';

export function AdminDashboardPage() {
  const [tab, setTab] = useState('trains');
  const [overview, setOverview] = useState(null);
  const [trains, setTrains] = useState([]);
  const [stations, setStations] = useState([]);
  const [feedbackData, setFeedbackData] = useState({ feedback: [], stats: null });
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  // Station form
  const [stationForm, setStationForm] = useState({
    id: null, code: '', name: '', city: '', state: '', latitude: '', longitude: '', zone: 'ER', platforms: 4
  });

  // Train form
  const [trainForm, setTrainForm] = useState({
    id: null, train_number: '', train_name: '', train_type: 'Superfast',
    source_station_id: '', destination_station_id: '', average_speed_kmph: 70, runs_on: 'Daily'
  });

  // Route & schedule editor
  const [routeTrainId, setRouteTrainId] = useState('');
  const [routeStops, setRouteStops] = useState([]);

  const loadAll = useCallback(async () => {
    try {
      const [ov, tr, st, fb] = await Promise.all([
        apiRequest('/admin/overview'),
        apiRequest('/admin/trains'),
        apiRequest('/trains/stations'),
        apiRequest('/admin/feedback')
      ]);
      setOverview(ov);
      setTrains(tr.trains || []);
      setStations(st.stations || []);
      setFeedbackData(fb);

      if (!trainForm.source_station_id && st.stations?.length >= 2) {
        setTrainForm((prev) => ({
          ...prev,
          source_station_id: String(st.stations[0].id),
          destination_station_id: String(st.stations[1].id)
        }));
      }
      if (!routeTrainId && tr.trains?.length > 0) {
        setRouteTrainId(String(tr.trains[0].id));
      }
    } catch (err) {
      setError(err.message);
    }
  }, [routeTrainId, trainForm.source_station_id]);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    if (!routeTrainId) return;
    apiRequest(`/trains/${routeTrainId}`)
      .then((res) => setRouteStops(res.stops || []))
      .catch(() => {});
  }, [routeTrainId]);

  const notify = (msg) => {
    setError('');
    setMessage(msg);
  };

  // --- Simulation Controls ---
  const triggerTick = async () => {
    try {
      const res = await apiRequest('/admin/simulation/tick', { method: 'POST' });
      notify(`Simulation ticked: ${res.result.updated} trains updated.`);
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const toggleSource = async () => {
    const currentlyAvailable = overview?.simulation?.dataSource?.available;
    try {
      await apiRequest('/admin/simulation/toggle', {
        method: 'POST',
        body: JSON.stringify({
          available: !currentlyAvailable,
          errorMessage: !currentlyAvailable ? null : 'Simulated maintenance outage by Admin'
        })
      });
      notify(`Data source switched ${!currentlyAvailable ? 'ONLINE' : 'OFFLINE'}.`);
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  // --- Station CRUD ---
  const saveStation = async (e) => {
    e.preventDefault();
    try {
      if (stationForm.id) {
        await apiRequest(`/admin/stations/${stationForm.id}`, {
          method: 'PUT',
          body: JSON.stringify(stationForm)
        });
        notify('Station updated.');
      } else {
        await apiRequest('/admin/stations', {
          method: 'POST',
          body: JSON.stringify(stationForm)
        });
        notify('New station added.');
      }
      setStationForm({ id: null, code: '', name: '', city: '', state: '', latitude: '', longitude: '', zone: 'ER', platforms: 4 });
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const deleteStation = async (id) => {
    if (!window.confirm('Delete this station?')) return;
    try {
      await apiRequest(`/admin/stations/${id}`, { method: 'DELETE' });
      notify('Station deleted.');
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  // --- Train CRUD ---
  const saveTrain = async (e) => {
    e.preventDefault();
    try {
      if (trainForm.id) {
        await apiRequest(`/admin/trains/${trainForm.id}`, {
          method: 'PUT',
          body: JSON.stringify(trainForm)
        });
        notify('Train updated.');
      } else {
        await apiRequest('/admin/trains', {
          method: 'POST',
          body: JSON.stringify(trainForm)
        });
        notify('New train created with initial schedule and live tracking.');
      }
      setTrainForm({
        id: null, train_number: '', train_name: '', train_type: 'Superfast',
        source_station_id: stations[0]?.id ? String(stations[0].id) : '',
        destination_station_id: stations[1]?.id ? String(stations[1].id) : '',
        average_speed_kmph: 70, runs_on: 'Daily'
      });
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const deleteTrain = async (id) => {
    if (!window.confirm('Delete this train and its route/schedules?')) return;
    try {
      await apiRequest(`/admin/trains/${id}`, { method: 'DELETE' });
      notify('Train deleted.');
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const updateTrainStatus = async (trainId, running_status, delay_minutes) => {
    try {
      await apiRequest(`/admin/trains/${trainId}/status`, {
        method: 'PATCH',
        body: JSON.stringify({ running_status, delay_minutes })
      });
      notify(`Updated train running status to ${running_status}.`);
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  // --- Route & Schedule Editor ---
  const updateStopField = (idx, field, value) => {
    setRouteStops((prev) => prev.map((s, i) => (i === idx ? { ...s, [field]: value } : s)));
  };

  const addStopRow = () => {
    if (stations.length === 0) return;
    const lastKm = routeStops.length > 0 ? Number(routeStops[routeStops.length - 1].distance_from_source_km) : 0;
    setRouteStops((prev) => [
      ...prev,
      {
        station_id: stations[0].id,
        distance_from_source_km: lastKm + 100,
        platform_number: '1',
        halt_minutes: 5,
        scheduled_arrival: '12:00',
        scheduled_departure: '12:05',
        day_offset: 0
      }
    ]);
  };

  const removeStopRow = (idx) => {
    setRouteStops((prev) => prev.filter((_, i) => i !== idx));
  };

  const saveRouteSchedule = async () => {
    try {
      await apiRequest(`/admin/trains/${routeTrainId}/route-schedule`, {
        method: 'PUT',
        body: JSON.stringify({ stops: routeStops })
      });
      notify('Route and schedule saved.');
      loadAll();
    } catch (err) {
      setError(err.message);
    }
  };

  const dataSourceAvailable = overview?.simulation?.dataSource?.available ?? true;

  return (
    <div>
      <div className="flex-between" style={{ marginBottom: '1rem' }}>
        <div>
          <h1 style={{ margin: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
            <ShieldCheck size={26} /> Administrator Control Panel
          </h1>
          <p className="muted" style={{ margin: 0 }}>Manage trains, stations, routes, schedules, live simulation, and passenger feedback.</p>
        </div>
        <div className="flex-row">
          <button type="button" className="btn btn-primary btn-sm" onClick={triggerTick}>
            <RefreshCw size={15} /> Tick Simulation Now
          </button>
          <button
            type="button"
            className={`btn btn-sm ${dataSourceAvailable ? 'btn-secondary' : 'btn-accent'}`}
            onClick={toggleSource}
          >
            {dataSourceAvailable ? <><WifiOff size={15} /> Simulate Outage</> : <><Wifi size={15} /> Restore Data Source</>}
          </button>
        </div>
      </div>

      {message && (
        <div className="banner banner-success">
          <CheckCircle2 size={20} /> {message}
        </div>
      )}
      {error && (
        <div className="banner banner-danger">
          <AlertTriangle size={20} /> {error}
        </div>
      )}

      {overview && (
        <div className="grid grid-4" style={{ marginBottom: '1rem' }}>
          <div className="card">
            <div className="eta-box-label">Active Trains</div>
            <strong style={{ fontSize: '1.6rem' }}>{overview.counts.trains}</strong>
          </div>
          <div className="card">
            <div className="eta-box-label">Stations</div>
            <strong style={{ fontSize: '1.6rem' }}>{overview.counts.stations}</strong>
          </div>
          <div className="card">
            <div className="eta-box-label">Passengers</div>
            <strong style={{ fontSize: '1.6rem' }}>{overview.counts.passengers}</strong>
          </div>
          <div className="card">
            <div className="eta-box-label">Avg Feedback Rating</div>
            <strong style={{ fontSize: '1.6rem' }}>
              {overview.counts.averageRating} / 5 ({overview.counts.feedbackCount})
            </strong>
          </div>
        </div>
      )}

      <div className="flex-row" style={{ marginBottom: '1rem' }}>
        {[
          { id: 'trains', label: 'Trains & Status' },
          { id: 'stations', label: 'Stations' },
          { id: 'routes', label: 'Routes & Schedules' },
          { id: 'feedback', label: 'Passenger Feedback' }
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            className={`btn btn-sm ${tab === t.id ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setTab(t.id)}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'trains' && (
        <div className="grid" style={{ gap: '1rem' }}>
          <div className="card">
            <h2 style={{ marginTop: 0, fontSize: '1.15rem' }}>{trainForm.id ? 'Edit Train' : 'Add New Train'}</h2>
            <form onSubmit={saveTrain} className="grid grid-3">
              <div>
                <label>Train Number</label>
                <input value={trainForm.train_number} onChange={(e) => setTrainForm({ ...trainForm, train_number: e.target.value })} placeholder="e.g. 12311" required />
              </div>
              <div>
                <label>Train Name</label>
                <input value={trainForm.train_name} onChange={(e) => setTrainForm({ ...trainForm, train_name: e.target.value })} placeholder="e.g. Kalka Mail" required />
              </div>
              <div>
                <label>Train Type</label>
                <select value={trainForm.train_type} onChange={(e) => setTrainForm({ ...trainForm, train_type: e.target.value })}>
                  <option>Rajdhani</option>
                  <option>Shatabdi</option>
                  <option>Vande Bharat</option>
                  <option>Duronto</option>
                  <option>Superfast</option>
                  <option>Mail/Express</option>
                </select>
              </div>
              <div>
                <label>Source Station</label>
                <select value={trainForm.source_station_id} onChange={(e) => setTrainForm({ ...trainForm, source_station_id: e.target.value })}>
                  {stations.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.code})</option>)}
                </select>
              </div>
              <div>
                <label>Destination Station</label>
                <select value={trainForm.destination_station_id} onChange={(e) => setTrainForm({ ...trainForm, destination_station_id: e.target.value })}>
                  {stations.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.code})</option>)}
                </select>
              </div>
              <div>
                <label>Avg Speed (km/h) &amp; Runs On</label>
                <div className="flex-row">
                  <input type="number" value={trainForm.average_speed_kmph} onChange={(e) => setTrainForm({ ...trainForm, average_speed_kmph: e.target.value })} style={{ width: '95px' }} />
                  <input value={trainForm.runs_on} onChange={(e) => setTrainForm({ ...trainForm, runs_on: e.target.value })} style={{ flex: 1 }} />
                </div>
              </div>
              <div className="flex-row">
                <button type="submit" className="btn btn-primary btn-sm">
                  <Plus size={15} /> {trainForm.id ? 'Update Train' : 'Add Train'}
                </button>
                {trainForm.id && (
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => setTrainForm({ id: null, train_number: '', train_name: '', train_type: 'Superfast', source_station_id: String(stations[0]?.id || ''), destination_station_id: String(stations[1]?.id || ''), average_speed_kmph: 70, runs_on: 'Daily' })}>
                    Cancel Edit
                  </button>
                )}
              </div>
            </form>
          </div>

          <div className="card">
            <h2 style={{ marginTop: 0, fontSize: '1.15rem' }}>All Trains ({trains.length})</h2>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Train</th>
                    <th>Route</th>
                    <th>Status</th>
                    <th>Delay</th>
                    <th>Quick Status Override</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {trains.map((tr) => (
                    <tr key={tr.id}>
                      <td>
                        <strong className="mono">{tr.train_number}</strong><br />
                        <span>{tr.train_name}</span>
                      </td>
                      <td>{tr.source_code} → {tr.destination_code}</td>
                      <td><StatusBadge status={tr.running_status} delayMinutes={tr.delay_minutes} isStale={tr.is_stale} /></td>
                      <td className="mono">{tr.delay_minutes || 0} min</td>
                      <td>
                        <div className="flex-row">
                          <button type="button" className="btn btn-secondary btn-sm" onClick={() => updateTrainStatus(tr.id, 'On Time', 0)}>On Time</button>
                          <button type="button" className="btn btn-secondary btn-sm" onClick={() => updateTrainStatus(tr.id, 'Delayed', 25)}>+25m Delay</button>
                          <button type="button" className="btn btn-secondary btn-sm" onClick={() => updateTrainStatus(tr.id, 'Cancelled', 0)}>Cancel</button>
                        </div>
                      </td>
                      <td>
                        <div className="flex-row">
                          <button
                            type="button"
                            className="btn btn-secondary btn-sm"
                            onClick={() => setTrainForm({
                              id: tr.id,
                              train_number: tr.train_number,
                              train_name: tr.train_name,
                              train_type: tr.train_type,
                              source_station_id: String(tr.source_station_id),
                              destination_station_id: String(tr.destination_station_id),
                              average_speed_kmph: tr.average_speed_kmph,
                              runs_on: tr.runs_on
                            })}
                          >
                            <Edit3 size={14} />
                          </button>
                          <button type="button" className="btn btn-danger btn-sm" onClick={() => deleteTrain(tr.id)}>
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'stations' && (
        <div className="grid" style={{ gap: '1rem' }}>
          <div className="card">
            <h2 style={{ marginTop: 0, fontSize: '1.15rem' }}>{stationForm.id ? 'Edit Station' : 'Add Station'}</h2>
            <form onSubmit={saveStation} className="grid grid-4">
              <div><label>Code</label><input value={stationForm.code} onChange={(e) => setStationForm({ ...stationForm, code: e.target.value })} placeholder="e.g. RNC" required /></div>
              <div><label>Name</label><input value={stationForm.name} onChange={(e) => setStationForm({ ...stationForm, name: e.target.value })} placeholder="e.g. Ranchi Junction" required /></div>
              <div><label>City</label><input value={stationForm.city} onChange={(e) => setStationForm({ ...stationForm, city: e.target.value })} placeholder="Ranchi" required /></div>
              <div><label>State</label><input value={stationForm.state} onChange={(e) => setStationForm({ ...stationForm, state: e.target.value })} placeholder="Jharkhand" required /></div>
              <div><label>Latitude</label><input type="number" step="0.0001" value={stationForm.latitude} onChange={(e) => setStationForm({ ...stationForm, latitude: e.target.value })} placeholder="23.3441" required /></div>
              <div><label>Longitude</label><input type="number" step="0.0001" value={stationForm.longitude} onChange={(e) => setStationForm({ ...stationForm, longitude: e.target.value })} placeholder="85.3096" required /></div>
              <div><label>Zone</label><input value={stationForm.zone} onChange={(e) => setStationForm({ ...stationForm, zone: e.target.value })} /></div>
              <div className="flex-row" style={{ alignItems: 'end' }}>
                <button type="submit" className="btn btn-primary btn-sm">
                  <Plus size={15} /> {stationForm.id ? 'Update Station' : 'Add Station'}
                </button>
                {stationForm.id && (
                  <button type="button" className="btn btn-secondary btn-sm" onClick={() => setStationForm({ id: null, code: '', name: '', city: '', state: '', latitude: '', longitude: '', zone: 'ER', platforms: 4 })}>Cancel</button>
                )}
              </div>
            </form>
          </div>

          <div className="card">
            <h2 style={{ marginTop: 0, fontSize: '1.15rem' }}>All Stations ({stations.length})</h2>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr><th>Code</th><th>Name</th><th>City / State</th><th>Coordinates</th><th>Zone</th><th>Actions</th></tr>
                </thead>
                <tbody>
                  {stations.map((s) => (
                    <tr key={s.id}>
                      <td className="mono"><strong>{s.code}</strong></td>
                      <td>{s.name}</td>
                      <td>{s.city}, {s.state}</td>
                      <td className="mono">{s.latitude}, {s.longitude}</td>
                      <td>{s.zone}</td>
                      <td>
                        <div className="flex-row">
                          <button type="button" className="btn btn-secondary btn-sm" onClick={() => setStationForm({ ...s })}><Edit3 size={14} /></button>
                          <button type="button" className="btn btn-danger btn-sm" onClick={() => deleteStation(s.id)}><Trash2 size={14} /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'routes' && (
        <div className="card">
          <div className="flex-between" style={{ marginBottom: '1rem' }}>
            <div style={{ flex: '1 1 320px' }}>
              <label htmlFor="route-train-select">Select Train to Manage Route &amp; Schedule</label>
              <select id="route-train-select" value={routeTrainId} onChange={(e) => setRouteTrainId(e.target.value)}>
                {trains.map((t) => <option key={t.id} value={t.id}>{t.train_number} — {t.train_name}</option>)}
              </select>
            </div>
            <div className="flex-row">
              <button type="button" className="btn btn-secondary btn-sm" onClick={addStopRow}>
                <Plus size={15} /> Add Stop
              </button>
              <button type="button" className="btn btn-primary btn-sm" onClick={saveRouteSchedule}>
                Save Route &amp; Schedule
              </button>
            </div>
          </div>

          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Order</th>
                  <th>Station</th>
                  <th>Distance (km)</th>
                  <th>Platform</th>
                  <th>Halt (min)</th>
                  <th>Sched Arr</th>
                  <th>Sched Dep</th>
                  <th>Day</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {routeStops.map((stop, idx) => (
                  <tr key={`${stop.station_id}-${idx}`}>
                    <td>{idx + 1}</td>
                    <td>
                      <select value={stop.station_id} onChange={(e) => updateStopField(idx, 'station_id', Number(e.target.value))}>
                        {stations.map((s) => <option key={s.id} value={s.id}>{s.name} ({s.code})</option>)}
                      </select>
                    </td>
                    <td><input type="number" value={stop.distance_from_source_km} onChange={(e) => updateStopField(idx, 'distance_from_source_km', Number(e.target.value))} style={{ width: 90 }} /></td>
                    <td><input value={stop.platform_number || '1'} onChange={(e) => updateStopField(idx, 'platform_number', e.target.value)} style={{ width: 65 }} /></td>
                    <td><input type="number" value={stop.halt_minutes} onChange={(e) => updateStopField(idx, 'halt_minutes', Number(e.target.value))} style={{ width: 70 }} /></td>
                    <td><input value={stop.scheduled_arrival || ''} placeholder="HH:MM" onChange={(e) => updateStopField(idx, 'scheduled_arrival', e.target.value || null)} style={{ width: 95 }} /></td>
                    <td><input value={stop.scheduled_departure || ''} placeholder="HH:MM" onChange={(e) => updateStopField(idx, 'scheduled_departure', e.target.value || null)} style={{ width: 95 }} /></td>
                    <td><input type="number" value={stop.day_offset || 0} onChange={(e) => updateStopField(idx, 'day_offset', Number(e.target.value))} style={{ width: 65 }} /></td>
                    <td>
                      {routeStops.length > 2 && (
                        <button type="button" className="btn btn-danger btn-sm" onClick={() => removeStopRow(idx)}><Trash2 size={14} /></button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'feedback' && (
        <div className="card">
          <div className="flex-between" style={{ marginBottom: '1rem' }}>
            <h2 style={{ margin: 0 }}>Passenger Feedback &amp; Ratings</h2>
            {feedbackData.stats && (
              <div className="pill pill-info" style={{ fontSize: '0.95rem', padding: '0.45rem 0.9rem' }}>
                <Star size={16} /> Average Rating: {feedbackData.stats.average_rating} / 5 ({feedbackData.stats.total} reviews)
              </div>
            )}
          </div>

          {!feedbackData.feedback?.length ? (
            <p className="muted">No passenger feedback submitted yet.</p>
          ) : (
            <div className="grid" style={{ gap: '0.75rem' }}>
              {feedbackData.feedback.map((f) => (
                <div key={f.id} style={{ border: '1px solid var(--border)', borderRadius: 10, padding: '0.9rem' }}>
                  <div className="flex-between">
                    <div>
                      <strong>{f.user_name}</strong> <span className="muted">({f.user_email})</span>
                      {f.train_number && (
                        <span className="pill pill-neutral" style={{ marginLeft: 8 }}>
                          #{f.train_number} {f.train_name}
                        </span>
                      )}
                    </div>
                    <span className="pill pill-success">{f.rating} / 5 ★</span>
                  </div>
                  <p style={{ margin: '0.45rem 0' }}>{f.comment}</p>
                  <span className="muted" style={{ fontSize: '0.8rem' }}>{formatLastUpdated(f.created_at)}</span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
