import { ChevronLeft, ChevronRight, ChevronsUpDown, ChevronUp, ChevronDown, Download, Inbox, Search, SearchX, X } from 'lucide-react';
import { useEffect, useMemo, useState, type ReactNode } from 'react';
import { ICON } from '../lib/ui';
import { EmptyState } from './EmptyState';
import { TableSkeleton } from './Skeleton';

export interface Column<T> {
  key: string;
  header: string;
  render: (row: T) => ReactNode;
  /** Plain value used for sorting, searching and CSV export. */
  value: (row: T) => string | number;
  align?: 'left' | 'right';
  mono?: boolean;
  /** Text written to CSV export; defaults to value(). */
  exportValue?: (row: T) => string | number;
}

interface Props<T extends { id: string }> {
  rows: T[];
  columns: Column<T>[];
  loading?: boolean;
  onRowClick?: (row: T) => void;
  pageSize?: number;
  searchable?: boolean;
  searchPlaceholder?: string;
  exportName?: string;
  toolbar?: ReactNode;
  emptyTitle?: string;
  emptyText?: ReactNode;
}

type Sort = { key: string; dir: 'asc' | 'desc' } | null;

function toCsv<T>(rows: T[], columns: Column<T>[]): string {
  const cell = (v: string | number) => `"${String(v).replaceAll('"', '""')}"`;
  return [columns.map((c) => cell(c.header)), ...rows.map((r) => columns.map((c) => cell((c.exportValue ?? c.value)(r))))]
    .map((line) => line.join(','))
    .join('\r\n');
}

export function DataTable<T extends { id: string }>({
  rows, columns, loading, onRowClick, pageSize = 12, searchable = true,
  searchPlaceholder = 'Search records…', exportName, toolbar,
  emptyTitle = 'No records yet', emptyText = 'Records will appear here once they are created in the platform.',
}: Props<T>) {
  const [query, setQuery] = useState('');
  const [sort, setSort] = useState<Sort>(null);
  const [page, setPage] = useState(0);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    let out = q ? rows.filter((r) => columns.some((c) => String(c.value(r)).toLowerCase().includes(q))) : rows;
    if (sort) {
      const col = columns.find((c) => c.key === sort.key);
      if (col) {
        out = [...out].sort((a, b) => {
          const av = col.value(a);
          const bv = col.value(b);
          const cmp = typeof av === 'number' && typeof bv === 'number'
            ? av - bv
            : String(av).localeCompare(String(bv), undefined, { numeric: true });
          return sort.dir === 'asc' ? cmp : -cmp;
        });
      }
    }
    return out;
  }, [rows, columns, query, sort]);

  const pageCount = Math.max(1, Math.ceil(filtered.length / pageSize));
  useEffect(() => { setPage(0); }, [query, sort, rows]);
  const current = filtered.slice(page * pageSize, page * pageSize + pageSize);

  const toggleSort = (key: string) =>
    setSort((s) => (s?.key !== key ? { key, dir: 'asc' } : s.dir === 'asc' ? { key, dir: 'desc' } : null));

  const exportCsv = () => {
    const blob = new Blob([toCsv(filtered, columns)], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${exportName ?? 'export'}-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const showToolbar = searchable || exportName || toolbar;

  return (
    <div className="datatable">
      {showToolbar && (
        <div className="table-toolbar">
          {searchable && (
            <label className="search">
              <Search size={ICON.sm} />
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={searchPlaceholder}
                aria-label="Search table"
                disabled={loading}
              />
              {query && (
                <button type="button" className="icon-btn ghost" aria-label="Clear search" onClick={() => setQuery('')}>
                  <X size={ICON.xs} />
                </button>
              )}
            </label>
          )}
          <div className="toolbar-actions">
            {toolbar}
            {exportName && (
              <button type="button" className="btn btn-secondary" onClick={exportCsv} disabled={loading || !filtered.length}>
                <Download size={ICON.sm} /> Export CSV
              </button>
            )}
          </div>
        </div>
      )}

      {loading ? (
        <TableSkeleton columns={columns.length} />
      ) : !rows.length ? (
        <EmptyState icon={Inbox} title={emptyTitle} description={emptyText} />
      ) : !filtered.length ? (
        <EmptyState
          icon={SearchX}
          title="No matching records"
          description={<>Nothing matches “{query}”. Try a different term.</>}
          action={<button type="button" className="btn btn-secondary" onClick={() => setQuery('')}>Clear search</button>}
        />
      ) : (
        <>
          <div className="table-wrap">
            <table className="table">
              <thead>
                <tr>
                  {columns.map((c) => {
                    const active = sort?.key === c.key;
                    const SortIcon = !active ? ChevronsUpDown : sort.dir === 'asc' ? ChevronUp : ChevronDown;
                    return (
                      <th
                        key={c.key}
                        className={c.align === 'right' ? 'right' : undefined}
                        aria-sort={active ? (sort.dir === 'asc' ? 'ascending' : 'descending') : 'none'}
                      >
                        <button type="button" className={`th-btn ${active ? 'active' : ''}`} onClick={() => toggleSort(c.key)}>
                          {c.header}
                          <SortIcon size={ICON.xs} />
                        </button>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody key={`${page}-${query}-${sort?.key}-${sort?.dir}`} className="fade-rows">
                {current.map((row) => (
                  <tr
                    key={row.id}
                    className={onRowClick ? 'clickable' : undefined}
                    tabIndex={onRowClick ? 0 : undefined}
                    onClick={onRowClick ? () => onRowClick(row) : undefined}
                    onKeyDown={onRowClick ? (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onRowClick(row); } } : undefined}
                  >
                    {columns.map((c) => (
                      <td key={c.key} className={[c.align === 'right' ? 'right' : '', c.mono ? 'mono' : ''].join(' ').trim() || undefined}>
                        {c.render(row)}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="table-footer">
            <span>
              Showing <b>{page * pageSize + 1}–{Math.min(filtered.length, (page + 1) * pageSize)}</b> of <b>{filtered.length}</b>
              {filtered.length !== rows.length && <> (filtered from {rows.length})</>}
            </span>
            {pageCount > 1 && (
              <div className="pager">
                <button type="button" className="icon-btn" aria-label="Previous page" disabled={page === 0} onClick={() => setPage((p) => p - 1)}>
                  <ChevronLeft size={ICON.sm} />
                </button>
                <span>Page {page + 1} of {pageCount}</span>
                <button type="button" className="icon-btn" aria-label="Next page" disabled={page >= pageCount - 1} onClick={() => setPage((p) => p + 1)}>
                  <ChevronRight size={ICON.sm} />
                </button>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
