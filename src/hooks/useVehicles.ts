import { useEffect, useMemo, useState } from 'react';
import { fetchVehicles } from '../api/vehicles';
import type { Vehicle } from '../types';

export function useVehicles() {
  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [lastSync, setLastSync] = useState<Date | null>(null);

  useEffect(() => {
    let mounted = true;
    let timeout: number | undefined;
    const controller = new AbortController();

    const load = async () => {
      try {
        const next = await fetchVehicles(controller.signal);
        if (!mounted) return;
        setVehicles(next);
        setLastSync(new Date());
        setError(null);
      } catch {
        if (!mounted) return;
        setError('Nu pot citi feed-ul realtime momentan.');
      } finally {
        if (mounted) {
          setLoading(false);
          timeout = window.setTimeout(load, 10_000);
        }
      }
    };

    load();

    return () => {
      mounted = false;
      controller.abort();
      if (timeout) window.clearTimeout(timeout);
    };
  }, []);

  return useMemo(() => ({ vehicles, loading, error, lastSync }), [vehicles, loading, error, lastSync]);
}
