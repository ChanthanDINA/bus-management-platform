import { useEffect, useState } from 'react';
import type { Kpis } from '../config/modules';
import { ApiError, request } from './api';
import type { Row } from './columns';

/** Dataset rows are cached per session; Refresh clears the cache. */
const cache = new Map<string, Row[]>();
export const invalidateDatasets = () => cache.clear();

export interface DatasetState { rows: Row[]; loading: boolean; error: string; forbidden: boolean }

export function useDataset(name: string, refreshKey: number): DatasetState {
  const [state, setState] = useState<DatasetState>(() => ({ rows: cache.get(name) ?? [], loading: !cache.has(name), error: '', forbidden: false }));

  useEffect(() => {
    let alive = true;
    const cached = cache.get(name);
    if (cached) { setState({ rows: cached, loading: false, error: '', forbidden: false }); return; }
    setState({ rows: [], loading: true, error: '', forbidden: false });
    request<Row[]>(`/modules/data/${encodeURIComponent(name)}`)
      .then((rows) => { cache.set(name, rows); if (alive) setState({ rows, loading: false, error: '', forbidden: false }); })
      .catch((e: ApiError) => { if (alive) setState({ rows: [], loading: false, error: e.message, forbidden: e.status === 403 }); });
    return () => { alive = false; };
  }, [name, refreshKey]);

  return state;
}

export function useKpis(refreshKey: number) {
  const [kpis, setKpis] = useState<Kpis>({});
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    let alive = true;
    request<Kpis>('/modules/kpis')
      .then((k) => { if (alive) setKpis(k); })
      .catch(() => { /* KPI cards fall back to zero; the table views report errors */ })
      .finally(() => { if (alive) setLoading(false); });
    return () => { alive = false; };
  }, [refreshKey]);
  return { kpis, loading };
}
