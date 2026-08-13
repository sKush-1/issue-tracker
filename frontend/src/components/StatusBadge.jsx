// ============================================================
// components/StatusBadge.jsx
// ============================================================

export default function StatusBadge({ status }) {
  const isHealthy = status === 'Healthy';
  return (
    <span className={`status-badge ${isHealthy ? 'status-healthy' : 'status-failing'}`}>
      <span className="status-badge-dot" />
      {status}
    </span>
  );
}
