// ============================================================
// components/StatusToggle.jsx
// ============================================================
// Renders "Mark as Resolved" (if Failing) or "Simulate Outage"
// (if Healthy) button. Shows an inline spinner while the PATCH
// request is in-flight.
// ============================================================

import { useState } from 'react';

export default function StatusToggle({ componentId, currentStatus, onToggle }) {
  const [pending, setPending] = useState(false);

  const isFailure  = currentStatus === 'Failing';
  const nextStatus = isFailure ? 'Healthy' : 'Failing';
  const label      = isFailure ? '✓ Mark as Resolved' : '⚡ Simulate Outage';
  const btnClass   = isFailure ? 'action-btn-resolve' : 'action-btn-outage';

  async function handleClick() {
    if (pending) return;
    setPending(true);
    try {
      await onToggle(componentId, nextStatus);
    } finally {
      setPending(false);
    }
  }

  return (
    <button
      id={`status-toggle-${componentId}`}
      className={`action-btn ${btnClass}`}
      onClick={handleClick}
      disabled={pending}
      aria-label={`${label} for this component`}
    >
      {pending
        ? <><span className="btn-spinner" />{isFailure ? 'Resolving…' : 'Simulating…'}</>
        : label
      }
    </button>
  );
}
