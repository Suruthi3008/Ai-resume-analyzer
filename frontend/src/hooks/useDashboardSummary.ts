import { useCallback, useEffect, useState } from 'react';
import { dashboardApi } from '../api/dashboard';
import { getErrorMessage } from '../api/client';
import type { DashboardSummary } from '../types/dashboard';

export function useDashboardSummary() {
  const [data, setData] = useState<DashboardSummary | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    setError(null);
    dashboardApi
      .summary()
      .then((summary) => {
        if (!cancelled) setData(summary);
      })
      .catch((err) => {
        if (!cancelled) setError(getErrorMessage(err, 'Could not load your dashboard.'));
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return { data, isLoading, error, reload };
}
