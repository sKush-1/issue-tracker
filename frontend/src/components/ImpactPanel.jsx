// ============================================================
// components/ImpactPanel.jsx
// ============================================================
// Renders the blast-radius analysis for a selected component.
// Handles: loading, 503 error, zero-impact, and full result states.
// ============================================================

import StatusBadge from './StatusBadge.jsx';
import PriorityBadge from './PriorityBadge.jsx';
import AlertBanner from './AlertBanner.jsx';

// ── Helper: Section wrapper ───────────────────────────────

function ImpactSection({ icon, title, count, colorClass, children }) {
  return (
    <div className="impact-section animate-in">
      <div className="impact-section-header">
        <div className={`impact-section-icon ${colorClass}`}>{icon}</div>
        <span className="impact-section-title">{title}</span>
        <span className={`impact-section-count ${colorClass}`}>{count}</span>
      </div>
      <div className="impact-section-body">{children}</div>
    </div>
  );
}

// ── Sub-states ────────────────────────────────────────────

function LoadingState() {
  return (
    <div className="state-container" aria-live="polite" aria-label="Loading impact analysis">
      <div className="spinner" />
      <p className="state-title">Analysing blast radius…</p>
      <p className="state-description">Running multi-hop graph traversal on the dependency graph</p>
    </div>
  );
}

function EmptyState() {
  return (
    <div className="state-container">
      <div className="state-icon">🎯</div>
      <p className="state-title">Select a component</p>
      <p className="state-description">
        Click any component on the left to visualize its blast radius — which services,
        tasks, and teams would be affected if it fails.
      </p>
    </div>
  );
}

function ZeroImpactState({ componentName }) {
  return (
    <div className="state-container animate-in">
      <div className="state-icon">✅</div>
      <p className="state-title">Zero downstream impact</p>
      <p className="state-description">
        <strong style={{ color: 'var(--color-text-primary)' }}>{componentName}</strong>{' '}
        failure blocks 0 downstream tasks. No other components depend on it.
      </p>
    </div>
  );
}

// ── Main component ────────────────────────────────────────

export default function ImpactPanel({ selectedId, impact, loading, error }) {

  if (!selectedId && !loading) {
    return <EmptyState />;
  }

  if (loading) {
    return <LoadingState />;
  }

  if (error) {
    return (
      <div style={{ padding: '20px' }}>
        <AlertBanner message={error.message} />
      </div>
    );
  }

  if (!impact) return null;

  const { target, impact: data } = impact;
  const { affectedComponents, affectedTasks, affectedTeams, summary } = data;
  const isZeroImpact = summary.taskCount === 0 && summary.componentCount === 0;

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '16px', padding: '4px 0' }}>

      {/* Target component header */}
      <div className="target-component-header animate-in">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '12px' }}>
          <div>
            <p className="target-label">Blast Radius Analysis</p>
            <h2 className="target-name">{target.name}</h2>
            <p className="target-description">{target.description}</p>
          </div>
          <StatusBadge status={target.status} />
        </div>
      </div>

      {/* Summary cards */}
      {!isZeroImpact && (
        <div className="summary-grid animate-in">
          <div className="summary-card">
            <div className="summary-number" style={{ color: 'var(--color-failing)' }}>
              {summary.componentCount}
            </div>
            <div className="summary-label">Components</div>
          </div>
          <div className="summary-card">
            <div className="summary-number" style={{ color: 'var(--color-accent)' }}>
              {summary.taskCount}
            </div>
            <div className="summary-label">Tasks Blocked</div>
          </div>
          <div className="summary-card">
            <div className="summary-number" style={{ color: '#b794f4' }}>
              {summary.teamCount}
            </div>
            <div className="summary-label">Teams Affected</div>
          </div>
        </div>
      )}

      {/* Zero impact state */}
      {isZeroImpact && <ZeroImpactState componentName={target.name} />}

      {/* Affected components */}
      {affectedComponents.length > 0 && (
        <ImpactSection
          icon="🧩"
          title="Dependent Components"
          count={affectedComponents.length}
          colorClass="priority-critical"
        >
          {affectedComponents.map((comp) => (
            <div key={comp.id} className="impact-item">
              <span className="impact-item-name">{comp.name}</span>
              <StatusBadge status={comp.status} />
            </div>
          ))}
        </ImpactSection>
      )}

      {/* Blocked tasks */}
      {affectedTasks.length > 0 && (
        <ImpactSection
          icon="📋"
          title="Tasks Blocked"
          count={affectedTasks.length}
          colorClass="priority-high"
        >
          {affectedTasks.map((task) => (
            <div key={task.id} className="impact-item">
              <span className="impact-item-name">{task.title}</span>
              <PriorityBadge priority={task.priority} />
            </div>
          ))}
        </ImpactSection>
      )}

      {/* Affected teams */}
      {affectedTeams.length > 0 && (
        <ImpactSection
          icon="👥"
          title="Teams On-Call"
          count={affectedTeams.length}
          colorClass="priority-medium"
        >
          {affectedTeams.map((team) => (
            <div key={team.id} className="impact-item">
              <span style={{ fontSize: '18px' }}>🏷️</span>
              <span className="impact-item-name">{team.name}</span>
            </div>
          ))}
        </ImpactSection>
      )}
    </div>
  );
}
