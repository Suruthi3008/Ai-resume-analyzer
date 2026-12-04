import { Dispatch, SetStateAction, useCallback, useEffect, useState } from 'react';
import { applicationsApi, ApplicationQuery } from '../api/applications';
import { getErrorMessage } from '../api/client';
import type { Application } from '../types/application';

/** Loads applications for a query. Exposes setItems so the board can update cards optimistically. */
export function useApplications(query: ApplicationQuery) {
  const [items, setItems] = useState<Application[]>([]);
  const [total, setTotal] = useState(0);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [version, setVersion] = useState(0);

  const queryKey = JSON.stringify(query);

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    setError(null);
    applicationsApi
      .list(JSON.parse(queryKey) as ApplicationQuery)
      .then((page) => {
        if (!cancelled) {
          setItems(page.items);
          setTotal(page.total);
        }
      })
      .catch((err) => {
        if (!cancelled) setError(getErrorMessage(err, 'Could not load applications.'));
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [queryKey, version]);

  const reload = useCallback(() => setVersion((v) => v + 1), []);

  return {
    items,
    total,
    isLoading,
    error,
    setItems: setItems as Dispatch<SetStateAction<Application[]>>,
    reload,
  };
}
