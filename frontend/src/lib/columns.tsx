import type { ReactNode } from 'react';
import type { Column } from '../components/DataTable';
import { StatusBadge } from '../components/StatusBadge';
import { fmt } from './format';

/** A dataset row from /modules/data/{name}: every row carries a text id. */
export type Row = Record<string, unknown> & { id: string };

export type ColType =
  | 'text' | 'strong' | 'code' | 'muted'
  | 'date' | 'datetime'
  | 'number' | 'decimal' | 'money' | 'percent' | 'progress'
  | 'status' | 'minutes' | 'deltaMinutes' | 'days' | 'km' | 'speed' | 'hours' | 'litres';

export interface ColSpec {
  key: string;
  header: string;
  type?: ColType;
  /** Row field holding the ISO currency for money columns (default USD). */
  currencyKey?: string;
}

const NUMERIC: ColType[] = ['number', 'decimal', 'money', 'percent', 'progress', 'minutes', 'deltaMinutes', 'days', 'km', 'speed', 'hours', 'litres'];

const num = (v: unknown) => (v === null || v === undefined || v === '' ? null : Number(v));
const str = (v: unknown) => (v === null || v === undefined ? '' : String(v));

function sortValue(type: ColType, v: unknown): string | number {
  if (type === 'date' || type === 'datetime') return v ? new Date(String(v)).getTime() : 0;
  if (NUMERIC.includes(type)) return num(v) ?? Number.NEGATIVE_INFINITY;
  return str(v);
}

function renderCell(spec: ColSpec, row: Row): ReactNode {
  const v = row[spec.key];
  const n = num(v);
  switch (spec.type ?? 'text') {
    case 'strong': return v == null || v === '' ? fmt.empty : <b>{str(v)}</b>;
    case 'code': return v == null || v === '' ? fmt.empty : <b className="mono">{str(v)}</b>;
    case 'muted': return <span className="muted">{v == null || v === '' ? fmt.empty : str(v)}</span>;
    case 'date': return fmt.date(v as string | null);
    case 'datetime': return fmt.dateTime(v as string | null);
    case 'number': return fmt.number(n);
    case 'decimal': return fmt.number(n, 2);
    case 'money': return fmt.money(n, str(row[spec.currencyKey ?? 'currency']).trim() || 'USD');
    case 'percent': return n === null ? fmt.empty : `${fmt.number(n, 1)}%`;
    case 'progress':
      return n === null ? fmt.empty : (
        <span className="progress-cell">
          <span className="progress-track"><span className="progress-fill" style={{ width: `${Math.min(100, Math.max(0, n))}%` }} /></span>
          {fmt.number(n, 0)}%
        </span>
      );
    case 'status': return v == null || v === '' ? fmt.empty : <StatusBadge status={str(v)} />;
    case 'minutes': return n === null ? fmt.empty : fmt.duration(n) === fmt.empty ? '0m' : fmt.duration(n);
    case 'deltaMinutes':
      if (n === null) return fmt.empty;
      if (Math.abs(n) < 1) return <span className="text-success">On plan</span>;
      return n > 0 ? <span className="text-warning">{fmt.duration(n)} late</span> : <span className="text-success">{fmt.duration(-n)} early</span>;
    case 'days':
      if (n === null) return fmt.empty;
      if (n < 0) return <span className="text-danger">{Math.abs(n)} d overdue</span>;
      return <span className={n <= 30 ? 'text-warning' : undefined}>{n} d</span>;
    case 'km': return n === null ? fmt.empty : `${fmt.number(n)} km`;
    case 'speed': return n === null ? fmt.empty : `${fmt.number(n)} km/h`;
    case 'hours': return n === null ? fmt.empty : `${fmt.number(n, 1)} h`;
    case 'litres': return n === null ? fmt.empty : `${fmt.number(n, 1)} L`;
    default: return v == null || v === '' ? fmt.empty : str(v);
  }
}

export function buildColumns(specs: ColSpec[]): Column<Row>[] {
  return specs.map((spec) => {
    const type = spec.type ?? 'text';
    return {
      key: spec.key,
      header: spec.header,
      align: NUMERIC.includes(type) ? 'right' : 'left',
      value: (row: Row) => sortValue(type, row[spec.key]),
      exportValue: (row: Row) => str(row[spec.key]),
      render: (row: Row) => renderCell(spec, row),
    };
  });
}

export { renderCell };
