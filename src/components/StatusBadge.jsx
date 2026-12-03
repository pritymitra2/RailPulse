import React from 'react';
import { CheckCircle2, AlertTriangle, XCircle, Clock, Flag } from 'lucide-react';

export function StatusBadge({ status, delayMinutes = 0, isStale = false }) {
  if (isStale) {
    return (
      <span className="pill pill-warning" title="Live refresh threshold exceeded">
        <AlertTriangle size={14} /> Not live (Stale)
      </span>
    );
  }

  switch (status) {
    case 'On Time':
      return (
        <span className="pill pill-success">
          <CheckCircle2 size={14} /> On Time
        </span>
      );
    case 'Delayed':
      return (
        <span className="pill pill-warning">
          <AlertTriangle size={14} /> Delayed (+{delayMinutes} min)
        </span>
      );
    case 'Cancelled':
      return (
        <span className="pill pill-danger">
          <XCircle size={14} /> Cancelled
        </span>
      );
    case 'Arrived':
      return (
        <span className="pill pill-info">
          <Flag size={14} /> Arrived
        </span>
      );
    case 'Not Started':
    default:
      return (
        <span className="pill pill-neutral">
          <Clock size={14} /> Not Started
        </span>
      );
  }
}
