const dateTime = new Intl.DateTimeFormat('en-GB', {
  day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
});
const dateOnly = new Intl.DateTimeFormat('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
const timeOnly = new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit' });

const EMPTY = '—';

function parse(value: string | null | undefined): Date | null {
  if (!value) return null;
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

export const fmt = {
  empty: EMPTY,
  dateTime: (v: string | null | undefined) => { const d = parse(v); return d ? dateTime.format(d) : EMPTY; },
  date: (v: string | null | undefined) => { const d = parse(v); return d ? dateOnly.format(d) : EMPTY; },
  time: (v: string | null | undefined) => { const d = parse(v); return d ? timeOnly.format(d) : EMPTY; },
  number: (v: string | number | null | undefined, digits = 0) =>
    v === null || v === undefined || v === '' ? EMPTY
      : Number(v).toLocaleString('en-US', { maximumFractionDigits: digits }),
  money: (v: string | number | null | undefined, currency = 'USD') => {
    if (v === null || v === undefined || v === '') return EMPTY;
    const digits = currency === 'KHR' ? 0 : 2;
    return new Intl.NumberFormat('en-US', { style: 'currency', currency, maximumFractionDigits: digits }).format(Number(v));
  },
  duration: (minutes: number | null | undefined) => {
    if (!minutes) return EMPTY;
    const h = Math.floor(minutes / 60);
    const m = minutes % 60;
    return h ? `${h}h ${m.toString().padStart(2, '0')}m` : `${m}m`;
  },
  label: (v: string | null | undefined) =>
    v ? v.toLowerCase().replaceAll('_', ' ').replace(/^\w/, (c) => c.toUpperCase()) : EMPTY,
  initials: (name: string) =>
    name.split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]!.toUpperCase()).join('') || '?',
  relative: (date: Date) => {
    const s = Math.round((Date.now() - date.getTime()) / 1000);
    if (s < 10) return 'just now';
    if (s < 60) return `${s}s ago`;
    const m = Math.round(s / 60);
    return m < 60 ? `${m} min ago` : timeOnly.format(date);
  },
};

/** Collapse a status string into one of the badge tones. */
export type Tone = 'success' | 'info' | 'warning' | 'danger' | 'neutral';
export function statusTone(status: string | null | undefined): Tone {
  const s = (status ?? '').toUpperCase();
  if (['ACTIVE', 'AVAILABLE', 'COMPLETED', 'CONFIRMED', 'ARRIVED', 'PAID'].includes(s)) return 'success';
  if (['SCHEDULED', 'BOARDING', 'IN_SERVICE', 'DEPARTED', 'IN_PROGRESS', 'HELD'].includes(s)) return 'info';
  if (['PENDING', 'DELAYED', 'UNDER_MAINTENANCE', 'ON_LEAVE', 'SUSPENDED'].includes(s)) return 'warning';
  if (['CANCELLED', 'RETIRED', 'INACTIVE', 'TERMINATED', 'EXPIRED', 'FAILED'].includes(s)) return 'danger';
  return 'neutral';
}
