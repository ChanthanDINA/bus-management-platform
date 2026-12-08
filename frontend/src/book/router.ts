import { useEffect, useState } from 'react';

/** Minimal hash router: #/path/segments?key=value */
export interface Location { path: string[]; query: URLSearchParams }

const parse = (): Location => {
  const raw = window.location.hash.replace(/^#\/?/, '');
  const [p = '', q = ''] = raw.split('?');
  return { path: p.split('/').filter(Boolean), query: new URLSearchParams(q) };
};

export function useLocation() {
  const [loc, setLoc] = useState(parse);
  useEffect(() => {
    const sync = () => { setLoc(parse()); window.scrollTo({ top: 0 }); };
    window.addEventListener('hashchange', sync);
    return () => window.removeEventListener('hashchange', sync);
  }, []);
  return loc;
}

export function go(path: string, query?: Record<string, string | number>) {
  const qs = query ? new URLSearchParams(Object.entries(query).map(([k, v]) => [k, String(v)])).toString() : '';
  window.location.hash = `/${path.replace(/^\//, '')}${qs ? `?${qs}` : ''}`;
}
