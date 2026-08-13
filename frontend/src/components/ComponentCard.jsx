// ============================================================
// components/ComponentCard.jsx
// ============================================================

import StatusBadge from './StatusBadge.jsx';

export default function ComponentCard({ component, isSelected, onClick }) {
  return (
    <button
      id={`component-card-${component.id}`}
      className={`component-card ${isSelected ? 'selected' : ''}`}
      onClick={() => onClick(component)}
      aria-pressed={isSelected}
      aria-label={`${component.name} — ${component.status}`}
    >
      <div className="component-card-header">
        <span className="component-name">{component.name}</span>
        <StatusBadge status={component.status} />
      </div>
      {component.description && (
        <p className="component-description">{component.description}</p>
      )}
    </button>
  );
}
