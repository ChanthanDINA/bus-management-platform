import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ApiError, request } from './api';
import type { EntityKey, Lookups, OpsData } from './types';

const ENDPOINTS: Record<EntityKey, string> = {
  trips: '/trips',
  buses: '/fleet/buses',
  drivers: '/fleet/drivers',
  stations: '/network/stations',
  routes: '/network/routes',
};

const EMPTY: OpsData = { trips: [], buses: [], drivers: [], stations: [], routes: [] };

export interface LoadResult { failed: { key: EntityKey; message: string }[]; unauthorized: boolean }

/**
 * Loads every operations collection in parallel. One failing endpoint does not
 * blank the others: successful collections update, failed ones keep their last value.
 */
export function useOpsData() {
  const [data, setData] = useState<OpsData>(EMPTY);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [updatedAt, setUpdatedAt] = useState<Date | null>(null);
  const inFlight = useRef(false);

  const load = useCallback(async (): Promise<LoadResult> => {
    if (inFlight.current) return { failed: [], unauthorized: false };
    inFlight.current = true;
    setRefreshing(true);
    const keys = Object.keys(ENDPOINTS) as EntityKey[];
    const results = await Promise.allSettled(keys.map((k) => request<unknown[]>(ENDPOINTS[k])));

    const failed: LoadResult['failed'] = [];
    let unauthorized = false;
    const patch: Partial<Record<EntityKey, unknown[]>> = {};
    results.forEach((result, i) => {
      const key = keys[i]!;
      if (result.status === 'fulfilled') patch[key] = Array.isArray(result.value) ? result.value : [];
      else {
        const error = result.reason as ApiError;
        if (error.status === 401) unauthorized = true;
        failed.push({ key, message: error.message });
      }
    });

    setData((prev) => ({ ...prev, ...(patch as Partial<OpsData>) }));
    if (failed.length < keys.length) setUpdatedAt(new Date());
    setLoading(false);
    setRefreshing(false);
    inFlight.current = false;
    return { failed, unauthorized };
  }, []);

  const lookups = useMemo<Lookups>(() => ({
    stations: new Map(data.stations.map((s) => [s.id, s])),
    routes: new Map(data.routes.map((r) => [r.id, r])),
    buses: new Map(data.buses.map((b) => [b.id, b])),
  }), [data.stations, data.routes, data.buses]);

  return { data, lookups, loading, refreshing, updatedAt, load };
}

/** Polls the readiness endpoint so the console reflects real API/database health. */
export function useHealth(check: () => Promise<boolean>, intervalMs = 30_000) {
  const [healthy, setHealthy] = useState<boolean | null>(null);
  useEffect(() => {
    let alive = true;
    const run = () => check().then((ok) => { if (alive) setHealthy(ok); });
    run();
    const id = window.setInterval(run, intervalMs);
    return () => { alive = false; window.clearInterval(id); };
  }, [check, intervalMs]);
  return healthy;
}
