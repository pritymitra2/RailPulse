import React, { useState, useEffect } from 'react';
import { Star, MessageSquare, CheckCircle2, AlertTriangle } from 'lucide-react';
import { apiRequest, formatLastUpdated } from '../utils/api';

export function FeedbackPage() {
  const [trains, setTrains] = useState([]);
  const [myFeedback, setMyFeedback] = useState([]);
  const [trainId, setTrainId] = useState('');
  const [rating, setRating] = useState(5);
  const [comment, setComment] = useState('');
  const [success, setSuccess] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const loadData = async () => {
    try {
      const [trRes, fbRes] = await Promise.all([
        apiRequest('/trains'),
        apiRequest('/feedback/my')
      ]);
      setTrains(trRes.trains || []);
      setMyFeedback(fbRes.feedback || []);
    } catch (err) {
      setError(err.message);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSuccess('');
    setError('');
    if (comment.trim().length < 4) {
      setError('Please enter a comment of at least 4 characters.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await apiRequest('/feedback', {
        method: 'POST',
        body: JSON.stringify({
          rating,
          comment: comment.trim(),
          trainId: trainId ? Number(trainId) : null
        })
      });
      setSuccess(res.message);
      setComment('');
      setRating(5);
      await loadData();
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="grid grid-2" style={{ alignItems: 'start' }}>
      <div className="card">
        <h1 style={{ marginTop: 0, display: 'flex', alignItems: 'center', gap: 8 }}>
          <MessageSquare size={24} /> Share Passenger Feedback
        </h1>
        <p className="muted">Help us improve arrival predictions and station display accuracy.</p>

        {success && (
          <div className="banner banner-success">
            <CheckCircle2 size={20} /> {success}
          </div>
        )}
        {error && (
          <div className="banner banner-danger">
            <AlertTriangle size={20} /> {error}
          </div>
        )}

        <form onSubmit={handleSubmit}>
          <div className="form-group">
            <label>Your Rating (1 to 5 Stars)</label>
            <div className="flex-row" role="radiogroup" aria-label="Rating">
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  type="button"
                  className={`btn btn-sm ${rating >= star ? 'btn-accent' : 'btn-secondary'}`}
                  onClick={() => setRating(star)}
                  aria-label={`${star} stars`}
                >
                  <Star size={17} fill={rating >= star ? '#fff' : 'none'} /> {star}
                </button>
              ))}
            </div>
          </div>

          <div className="form-group">
            <label htmlFor="fb-train">Related Train (Optional)</label>
            <select id="fb-train" value={trainId} onChange={(e) => setTrainId(e.target.value)}>
              <option value="">General System / App Experience</option>
              {trains.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.train_number} — {t.train_name}
                </option>
              ))}
            </select>
          </div>

          <div className="form-group">
            <label htmlFor="fb-comment">Comments &amp; Suggestions</label>
            <textarea
              id="fb-comment"
              rows={4}
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder="Tell us about ETA accuracy, map readability, or station alerts..."
            />
          </div>

          <button type="submit" className="btn btn-primary" style={{ width: '100%' }} disabled={submitting}>
            {submitting ? 'Submitting...' : 'Submit Feedback'}
          </button>
        </form>
      </div>

      <div className="card">
        <h2 style={{ marginTop: 0 }}>Your Submitted Feedback ({myFeedback.length})</h2>
        {myFeedback.length === 0 ? (
          <p className="muted">You haven't submitted any feedback yet.</p>
        ) : (
          <div className="grid" style={{ gap: '0.75rem' }}>
            {myFeedback.map((item) => (
              <div key={item.id} style={{ padding: '0.85rem', borderRadius: 10, border: '1px solid var(--border)' }}>
                <div className="flex-between">
                  <strong>{item.train_number ? `#${item.train_number} ${item.train_name}` : 'General Platform Feedback'}</strong>
                  <span className="pill pill-info">{item.rating} / 5 ★</span>
                </div>
                <p style={{ margin: '0.4rem 0' }}>{item.comment}</p>
                <span className="muted" style={{ fontSize: '0.8rem' }}>{formatLastUpdated(item.created_at)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
