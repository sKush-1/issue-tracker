// ============================================================
// hooks/useApi.js — Reusable data-fetching and mutation hooks
// ============================================================

import { useState, useEffect, useCallback, useRef } from 'react';

// In development, VITE_API_BASE_URL is proxied by Vite (vite.config.js → proxy).
// In production, set VITE_API_BASE_URL to the deployed backend URL so fetch
// calls go directly to the right host without needing a proxy.
const API_BASE = import.meta.env.VITE_API_BASE_URL
  ? `${import.meta.env.VITE_API_BASE_URL}/api`
  : '/api';


// ── Shared error normalizer ───────────────────────────────────
function normalizeError(err, res) {
  if (res?.status === 503) {
    return { type: '503', message: 'Database unreachable. The backend returned 503 Service Unavailable.' };
  }
  if (err?.name === 'TypeError' && err.message.includes('fetch')) {
    return { type: '503', message: 'Cannot reach the backend server. Is it running on port 3001?' };
  }
  return { type: 'generic', message: err?.message ?? 'Unknown error' };
}

// ── Generic PATCH helper ──────────────────────────────────────
async function patchJson(url, body) {
  const res = await fetch(url, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw Object.assign(new Error(data.message ?? `HTTP ${res.status}`), { status: res.status, res });
  return data;
}

/**
 * Fetches all components from the backend.
 * Exposes `updateComponentStatus` to patch a single component
 * in-place without a full refetch.
 */
export function useComponents() {
  const [components, setComponents] = useState([]);
  const [loading, setLoading]       = useState(true);
  const [error, setError]           = useState(null);

  const fetch_ = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API_BASE}/components`);
      if (res.status === 503) { setError(normalizeError(null, res)); return; }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setComponents(data);
    } catch (err) {
      setError(normalizeError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetch_(); }, [fetch_]);

  /**
   * PATCH /api/components/:id/status
   * On success, merges the updated component into local state so the
   * sidebar badge flips immediately without a full list refetch.
   * @returns {Promise<object>} updated component
   */
  const updateComponentStatus = useCallback(async (id, status) => {
    const updated = await patchJson(`${API_BASE}/components/${encodeURIComponent(id)}/status`, { status });
    setComponents((prev) =>
      prev.map((c) => (c.id === updated.id ? { ...c, status: updated.status } : c))
    );
    return updated;
  }, []);

  return { components, loading, error, refetch: fetch_, updateComponentStatus };
}

/**
 * Fetches the blast-radius impact for a component by id.
 * Exposes `refresh` for a manual re-fetch (e.g. after status toggle).
 * Exposes `updateTaskPriority` to patch a task and update local state.
 */
export function useImpact(componentId) {
  const [impact, setImpact] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState(null);
  // Keep a stable ref so refresh() doesn't need componentId in deps
  const componentIdRef = useRef(componentId);
  componentIdRef.current = componentId;

  const load = useCallback(async (id) => {
    if (!id) { setImpact(null); setError(null); return; }
    setLoading(true);
    setImpact(null);
    setError(null);
    try {
      const res = await fetch(`${API_BASE}/components/${encodeURIComponent(id)}/impact`);
      if (res.status === 503) { setError(normalizeError(null, res)); return; }
      if (res.status === 404) { setError({ type: '404', message: 'Component not found.' }); return; }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setImpact(data);
    } catch (err) {
      setError(normalizeError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    if (!componentId) { setImpact(null); setError(null); return; }
    load(componentId).then(() => { if (cancelled) { setImpact(null); } });
    return () => { cancelled = true; };
  }, [componentId, load]);

  /** Re-fetches impact for the currently selected component. */
  const refresh = useCallback(() => {
    if (componentIdRef.current) load(componentIdRef.current);
  }, [load]);

  /**
   * PATCH /api/tasks/:id/priority
   * Updates the task priority in Neo4j and merges result into local
   * impact state so the UI updates without a round-trip.
   * @returns {Promise<object>} updated task
   */
  const updateTaskPriority = useCallback(async (taskId, priority) => {
    const updated = await patchJson(`${API_BASE}/tasks/${encodeURIComponent(taskId)}/priority`, { priority });
    setImpact((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        impact: {
          ...prev.impact,
          affectedTasks: prev.impact.affectedTasks.map((t) =>
            t.id === updated.id ? { ...t, priority: updated.priority } : t
          ),
        },
      };
    });
    return updated;
  }, []);

  return { impact, loading, error, refresh, updateTaskPriority };
}
