import { Check, Copy } from 'lucide-react';
import { useCallback, useMemo, useState } from 'react';
import { DataTable } from '../components/DataTable';
import { Drawer } from '../components/Drawer';
import { useToast } from '../components/Toast';
import type { EntityConfig } from '../config/entities';
import type { Lookups } from '../lib/types';
import { ICON } from '../lib/ui';

interface Props<T extends { id: string }> {
  config: EntityConfig<T>;
  rows: T[];
  lookups: Lookups;
  loading: boolean;
}

export function Directory<T extends { id: string }>({ config, rows, lookups, loading }: Props<T>) {
  const [selected, setSelected] = useState<T | null>(null);
  const [open, setOpen] = useState(false);
  const columns = useMemo(() => config.columns(lookups), [config, lookups]);
  const Icon = config.icon;

  const show = useCallback((row: T) => { setSelected(row); setOpen(true); }, []);
  const close = useCallback(() => setOpen(false), []);

  return (
    <>
      <section className="card panel">
        <div className="panel-head">
          <div className="panel-title">
            <span className="icon-tile"><Icon size={ICON.md} /></span>
            <div>
              <h2>{config.title} directory</h2>
              <p>{config.description}</p>
            </div>
          </div>
          {!loading && <span className="chip">{rows.length.toLocaleString('en-US')} records</span>}
        </div>
        <DataTable
          rows={rows}
          columns={columns}
          loading={loading}
          onRowClick={show}
          searchPlaceholder={config.searchPlaceholder}
          exportName={`bmp-${config.key}`}
          emptyTitle={`No ${config.title.toLowerCase()} yet`}
          emptyText="Check that seed data has been loaded and the API is connected."
        />
      </section>

      <Drawer
        open={open}
        onClose={close}
        title={selected ? config.recordTitle(selected) : config.singular}
        subtitle={selected ? config.recordSubtitle(selected, lookups) : undefined}
      >
        {selected && (
          <>
            <dl className="detail-list">
              {config.fields(selected, lookups).map((f) => (
                <div key={f.label} className="detail-row">
                  <dt>{f.label}</dt>
                  <dd className={f.mono ? 'mono' : undefined}>{f.value}</dd>
                </div>
              ))}
            </dl>
            <RecordId id={selected.id} />
          </>
        )}
      </Drawer>
    </>
  );
}

function RecordId({ id }: { id: string }) {
  const notify = useToast();
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(id);
      setCopied(true);
      notify('success', 'Record ID copied');
      window.setTimeout(() => setCopied(false), 1500);
    } catch {
      notify('error', 'Could not copy', 'Clipboard access was blocked by the browser.');
    }
  };
  return (
    <div className="record-id">
      <span>Record ID</span>
      <code>{id}</code>
      <button type="button" className="icon-btn" aria-label="Copy record ID" onClick={copy}>
        {copied ? <Check size={ICON.sm} /> : <Copy size={ICON.sm} />}
      </button>
    </div>
  );
}
