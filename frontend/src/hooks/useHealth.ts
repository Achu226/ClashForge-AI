import { useCallback, useEffect, useState } from 'react';
import { fetchHealth } from '../services/apiClient';
import type { HealthResponse } from '../types/contracts';

export function useHealth() {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const data = await fetchHealth();
      setHealth(data);
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Backend unavailable');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const poll = async () => {
      try {
        const data = await fetchHealth();
        if (active) {
          setHealth(data);
          setError(null);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Backend unavailable');
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    void poll();
    const timer = window.setInterval(() => {
      void poll();
    }, 30000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  return { health, loading, error, refresh };
}
