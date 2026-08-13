// ============================================================
// components/PrioritySelect.jsx
// ============================================================
// Renders an inline <select> styled to match the PriorityBadge
// colour. On change, PATCHes the new priority and updates state
// via the onChangePriority callback.
// ============================================================

import { useState } from 'react';

const PRIORITIES = ['Critical', 'High', 'Medium', 'Low'];

const SEL_CLASS = {
  Critical: 'sel-critical',
  High:     'sel-high',
  Medium:   'sel-medium',
  Low:      'sel-low',
};

export default function PrioritySelect({ taskId, currentPriority, onChangePriority }) {
  const [pending, setPending] = useState(false);
  const [localPriority, setLocalPriority] = useState(currentPriority);

  // Keep in sync if parent state changes (e.g., after impact refresh)
  if (localPriority !== currentPriority && !pending) {
    setLocalPriority(currentPriority);
  }

  async function handleChange(e) {
    const newPriority = e.target.value;
    if (newPriority === localPriority || pending) return;
    // Optimistic update so the dropdown feels instant
    setLocalPriority(newPriority);
    setPending(true);
    try {
      await onChangePriority(taskId, newPriority);
    } catch {
      // Roll back on error
      setLocalPriority(currentPriority);
    } finally {
      setPending(false);
    }
  }

  return (
    <select
      id={`priority-select-${taskId}`}
      className={`priority-select ${SEL_CLASS[localPriority] ?? ''}`}
      value={localPriority}
      onChange={handleChange}
      disabled={pending}
      aria-label={`Change priority for this task`}
    >
      {PRIORITIES.map((p) => (
        <option key={p} value={p}>{p.toUpperCase()}</option>
      ))}
    </select>
  );
}
