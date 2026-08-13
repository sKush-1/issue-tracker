// ============================================================
// App.jsx — Root application component
// ============================================================

import { useState } from 'react';
import { useComponents, useImpact } from './hooks/useApi.js';
import ComponentCard from './components/ComponentCard.jsx';
import ImpactPanel from './components/ImpactPanel.jsx';
import AlertBanner from './components/AlertBanner.jsx';

// ── SVG logo icon ─────────────────────────────────────────
function GraphIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" fill="none" aria-hidden="true">
      <circle cx="8" cy="3" r="2" fill="white" opacity="0.9"/>
      <circle cx="3" cy="12" r="2" fill="white" opacity="0.9"/>
      <circle cx="13" cy="12" r="2" fill="white" opacity="0.9"/>
      <line x1="8" y1="5" x2="3" y2="10" stroke="white" strokeWidth="1.5" opacity="0.7"/>
      <line x1="8" y1="5" x2="13" y2="10" stroke="white" strokeWidth="1.5" opacity="0.7"/>
      <line x1="3" y1="12" x2="13" y2="12" stroke="white" strokeWidth="1.5" opacity="0.5"/>
    </svg>
  );
}

export default function App() {
  const [selectedComponent, setSelectedComponent] = useState(null);

  // Left panel: all components
  const {
    components,
    loading: componentsLoading,
    error: componentsError,
  } = useComponents();

  // Right panel: impact for selected component
  const {
    impact,
    loading: impactLoading,
    error: impactError,
  } = useImpact(selectedComponent?.id ?? null);

  const failingCount = components.filter((c) => c.status === 'Failing').length;
  const healthyCount = components.filter((c) => c.status === 'Healthy').length;

  function handleSelectComponent(component) {
    setSelectedComponent((prev) =>
      prev?.id === component.id ? null : component
    );
  }

  return (
    <div className="app-layout">
      {/* ── Header ───────────────────────────────────────── */}
      <header className="app-header">
        <div className="app-header-logo">
          <div className="app-header-logo-icon">
            <GraphIcon />
          </div>
          <span className="app-header-title">KG Issue Tracker</span>
        </div>

        {/* Health summary pills */}
        {!componentsLoading && !componentsError && components.length > 0 && (
          <div style={{ display: 'flex', gap: '8px', marginLeft: '24px' }}>
            <span className="status-badge status-healthy" style={{ fontSize: '12px' }}>
              <span className="status-badge-dot" />
              {healthyCount} Healthy
            </span>
            {failingCount > 0 && (
              <span className="status-badge status-failing" style={{ fontSize: '12px' }}>
                <span className="status-badge-dot" />
                {failingCount} Failing
              </span>
            )}
          </div>
        )}

        <span className="app-header-subtitle">Dependency &amp; Blast-Radius Analyzer</span>
      </header>

      {/* ── Body ─────────────────────────────────────────── */}
      <main className="app-body">

        {/* ── Left Panel: System Architecture ──────────── */}
        <aside className="panel panel-left">
          <div className="panel-header">
            <h1 className="panel-title">System Architecture</h1>
            {!componentsLoading && !componentsError && (
              <span className="panel-count">{components.length} nodes</span>
            )}
          </div>

          {/* 503 error from components fetch */}
          {componentsError && (
            <AlertBanner message={componentsError.message} />
          )}

          {/* Loading skeleton */}
          {componentsLoading && !componentsError && (
            Array.from({ length: 5 }).map((_, i) => (
              <div
                key={i}
                style={{
                  height: '72px',
                  background: 'var(--color-bg-elevated)',
                  borderRadius: 'var(--radius-md)',
                  border: '1px solid var(--color-border)',
                  opacity: 1 - i * 0.12,
                  animation: 'pulse-dot 1.5s ease-in-out infinite',
                }}
              />
            ))
          )}

          {/* Component list */}
          {!componentsLoading && !componentsError &&
            components.map((comp) => (
              <ComponentCard
                key={comp.id}
                component={comp}
                isSelected={selectedComponent?.id === comp.id}
                onClick={handleSelectComponent}
              />
            ))
          }
        </aside>

        {/* ── Right Panel: Impact Analysis ─────────────── */}
        <section
          className="panel panel-right"
          aria-label="Impact Analysis"
          aria-live="polite"
        >
          <div className="panel-header" style={{ background: 'var(--color-bg-base)' }}>
            <span className="panel-title">
              {selectedComponent ? `Impact — ${selectedComponent.name}` : 'Impact Analysis'}
            </span>
            {selectedComponent && (
              <button
                onClick={() => setSelectedComponent(null)}
                style={{
                  background: 'none',
                  border: '1px solid var(--color-border)',
                  color: 'var(--color-text-muted)',
                  fontSize: '11px',
                  padding: '3px 10px',
                  borderRadius: '6px',
                  cursor: 'pointer',
                  transition: 'all var(--transition-fast)',
                  fontFamily: 'var(--font-sans)',
                }}
                onMouseEnter={(e) => {
                  e.target.style.color = 'var(--color-text-primary)';
                  e.target.style.borderColor = 'rgba(255,255,255,0.15)';
                }}
                onMouseLeave={(e) => {
                  e.target.style.color = 'var(--color-text-muted)';
                  e.target.style.borderColor = 'var(--color-border)';
                }}
              >
                Clear ×
              </button>
            )}
          </div>

          <ImpactPanel
            selectedId={selectedComponent?.id}
            impact={impact}
            loading={impactLoading}
            error={impactError}
          />
        </section>
      </main>
    </div>
  );
}
