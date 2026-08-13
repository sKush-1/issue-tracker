// ============================================================
// components/AlertBanner.jsx
// ============================================================

export default function AlertBanner({ message }) {
  return (
    <div className="alert-banner alert-error" role="alert" aria-live="assertive">
      <span className="alert-icon">⚠️</span>
      <div className="alert-content">
        <strong>Service Unavailable (503)</strong>
        <span>{message}</span>
      </div>
    </div>
  );
}
