import { useCallback, useEffect, useRef, useState } from 'react';
import { useFocusEffect } from '@react-navigation/native';
import { ApiError, ApiResult, Meta } from './client';

/** Load one resource. `refresh()` re-fetches (pull-to-refresh), `reload()` shows the full loader. */
export function useApi<T>(fetcher: () => Promise<ApiResult<T>>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null);
  const [meta, setMeta] = useState<Meta>({});
  const [error, setError] = useState<ApiError | Error | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const seq = useRef(0);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const fetchIt = useCallback(fetcher, deps);

  const run = useCallback(
    async (mode: 'load' | 'refresh') => {
      const id = ++seq.current;
      if (mode === 'load') setLoading(true);
      else setRefreshing(true);
      try {
        const r = await fetchIt();
        if (id !== seq.current) return;
        setData(r.data);
        setMeta(r.meta);
        setError(null);
      } catch (e) {
        if (id === seq.current) setError(e as Error);
      } finally {
        if (id === seq.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [fetchIt],
  );

  useEffect(() => {
    run('load');
  }, [run]);

  return {
    data,
    meta,
    error,
    loading,
    refreshing,
    setData,
    refresh: () => run('refresh'),
    reload: () => run('load'),
  };
}

/** Cursor-paginated list: `?limit=20`, then `?cursor=nextCursor` while `hasMore`. */
export function usePaginated<T>(fetchPage: (cursor?: string | null) => Promise<ApiResult<T[]>>, deps: unknown[]) {
  const [items, setItems] = useState<T[]>([]);
  const [meta, setMeta] = useState<Meta>({});
  const [error, setError] = useState<ApiError | Error | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const cursor = useRef<string | null>(null);
  const hasMore = useRef(false);
  const seq = useRef(0);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const fetchIt = useCallback(fetchPage, deps);

  const first = useCallback(
    async (mode: 'load' | 'refresh') => {
      const id = ++seq.current;
      if (mode === 'load') setLoading(true);
      else setRefreshing(true);
      try {
        const r = await fetchIt(null);
        if (id !== seq.current) return;
        setItems(Array.isArray(r.data) ? r.data : []);
        setMeta(r.meta);
        cursor.current = r.meta.pagination?.nextCursor ?? null;
        hasMore.current = !!r.meta.pagination?.hasMore;
        setError(null);
      } catch (e) {
        if (id === seq.current) setError(e as Error);
      } finally {
        if (id === seq.current) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    },
    [fetchIt],
  );

  useEffect(() => {
    first('load');
  }, [first]);

  const loadMore = useCallback(async () => {
    if (!hasMore.current || loadingMore || loading) return;
    const id = seq.current;
    setLoadingMore(true);
    try {
      const r = await fetchIt(cursor.current);
      if (id !== seq.current) return;
      setItems(prev => prev.concat(Array.isArray(r.data) ? r.data : []));
      cursor.current = r.meta.pagination?.nextCursor ?? null;
      hasMore.current = !!r.meta.pagination?.hasMore;
    } catch {
      // Keep what we have; the next scroll retries.
    } finally {
      setLoadingMore(false);
    }
  }, [fetchIt, loadingMore, loading]);

  return {
    items,
    setItems,
    meta,
    error,
    loading,
    refreshing,
    loadingMore,
    loadMore,
    refresh: () => first('refresh'),
    reload: () => first('load'),
  };
}

/** Quietly re-fetch when a screen regains focus (skips the first focus – the initial load covers it). */
export function useRefreshOnFocus(refresh: () => void) {
  const first = useRef(true);
  const fn = useRef(refresh);
  fn.current = refresh;
  useFocusEffect(
    useCallback(() => {
      if (first.current) {
        first.current = false;
        return;
      }
      fn.current();
    }, []),
  );
}
