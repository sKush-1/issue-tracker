// ============================================================
// components/PriorityBadge.jsx
// ============================================================

const PRIORITY_CLASS = {
  Critical: 'priority-critical',
  High:     'priority-high',
  Medium:   'priority-medium',
  Low:      'priority-low',
};

export default function PriorityBadge({ priority }) {
  const cls = PRIORITY_CLASS[priority] ?? 'priority-low';
  return (
    <span className={`priority-badge ${cls}`}>{priority}</span>
  );
}
