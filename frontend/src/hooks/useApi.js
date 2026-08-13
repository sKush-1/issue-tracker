// ============================================================
// hooks/useApi.js — Reusable data-fetching hooks
// ============================================================

import { useState, useEffect, useCallback } from 'react';

const API_BASE = '/api';

/**
 * Fetches all components from the backend.
 * Automatically retries on mount.
 */
export function useComponents() {
  const [components, setComponents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetch_ = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`${API_BASE}/components`);
      if (res.status === 503) {
        setError({ type: '503', message: 'Database unreachable. The backend returned 503 Service Unavailable.' });
        return;
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      setComponents(data);
    } catch (err) {
      if (err.name === 'TypeError' && err.message.includes('fetch')) {
        // Network error — backend is down
        setError({ type: '503', message: 'Cannot reach the backend server. Is it running on port 3001?' });
      } else {
        setError({ type: 'generic', message: err.message });
      }
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { fetch_(); }, [fetch_]);

  return { components, loading, error, refetch: fetch_ };
}

/**
 * Fetches the blast-radius impact for a component by id.
 * Only triggers when `componentId` changes and is non-null.
 */
export function useImpact(componentId) {
  const [impact, setImpact] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!componentId) {
      setImpact(null);
      setError(null);
      return;
    }

    let cancelled = false;

    async function load() {
      setLoading(true);
      setImpact(null);
      setError(null);
      try {
        const res = await fetch(`${API_BASE}/components/${encodeURIComponent(componentId)}/impact`);
        if (cancelled) return;
        if (res.status === 503) {
          setError({ type: '503', message: 'Database unreachable. The backend returned 503 Service Unavailable.' });
          return;
        }
        if (res.status === 404) {
          setError({ type: '404', message: 'Component not found.' });
          return;
        }
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        const data = await res.json();
        setImpact(data);
      } catch (err) {
        if (cancelled) return;
        if (err.name === 'TypeError' && err.message.includes('fetch')) {
          setError({ type: '503', message: 'Cannot reach the backend server. Is it running on port 3001?' });
        } else {
          setError({ type: 'generic', message: err.message });
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => { cancelled = true; };
  }, [componentId]);

  return { impact, loading, error };
}
