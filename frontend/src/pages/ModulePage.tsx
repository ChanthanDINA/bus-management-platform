import { Lock, ServerCrash } from 'lucide-react';
import { useCallback, useMemo, useState, type CSSProperties } from 'react';
import { DataTable } from '../components/DataTable';
import { Drawer } from '../components/Drawer';
import { EmptyState } from '../components/EmptyState';
import { MetricCard } from '../components/MetricCard';
import { Tabs } from '../components/Tabs';
import type { Kpis, ModuleSpec } from '../config/modules';
import { buildColumns, renderCell, type Row } from '../lib/columns';
import { fmt } from '../lib/format';
import { ICON } from '../lib/ui';
import { useDataset } from '../lib/useModules';

interface Props {
  module: ModuleSpec;
  tabId: string;
  onTabChange: (tabId: string) => void;
  kpis: Kpis;
  kpisLoading: boolean;
  refreshKey: number;
}

const money = (n: number) => `$${Math.round(n).toLocaleString('en-US')}`;
const percent = (n: number) => `${n.toFixed(1)}%`;

export function ModulePage({ module, tabId, onTabChange, kpis, kpisLoading, refreshKey }: Props) {
  const tab = module.tabs.find((t) => t.id === tabId) ?? module.tabs[0]!;
  const { rows, loading, error, forbidden } = useDataset(tab.dataset, refreshKey);
  const columns = useMemo(() => buildColumns(tab.columns), [tab]);
  const [selected, setSelected] = useState<Row | null>(null);
  const [open, setOpen] = useState(false);
  const show = useCallback((row: Row) => { setSelected(row); setOpen(true); }, []);
  const close = useCallback(() => setOpen(false), []);
  const Icon = module.icon;

  return (
    <>
      <section className="metrics">
        {module.kpis.map((k, i) => {
          const value = Number(kpis[k.key] ?? 0);
          const hint = k.hint?.(kpis);
          return (
            <MetricCard
              key={k.key}
              index={i}
              loading={kpisLoading}
              icon={k.icon}
              label={k.label}
              value={value}
              format={k.format === 'money' ? money : k.format === 'percent' ? percent : undefined}
              decimals={k.format === 'percent' ? 1 : 0}
              hint={k.warnWhenPositive && value > 0 ? <span className="text-warning">{hint}</span> : hint}
            />
          );
        })}
      </section>

      <section className="card panel module-panel stagger" style={{ '--i': 4 } as CSSProperties}>
        <div className="panel-head">
          <div className="panel-title">
            <span className="icon-tile"><Icon size={ICON.md} /></span>
            <div>
              <h2>{tab.label}</h2>
              <p>{tab.description}</p>
            </div>
          </div>
          {!loading && !error && <span className="chip">{rows.length.toLocaleString('en-US')} records</span>}
        </div>

        <Tabs tabs={module.tabs} active={tab.id} onChange={onTabChange} />

        <div key={tab.id} className="tab-body">
          {forbidden ? (
            <EmptyState icon={Lock} title="You don't have access to this view" description="Ask an administrator for the Manager or Administrator role." />
          ) : error ? (
            <EmptyState icon={ServerCrash} title="Could not load this view" description={error} />
          ) : (
            <DataTable
              rows={rows}
              columns={columns}
              loading={loading}
              onRowClick={show}
              exportName={`bmp-${tab.dataset.replace('.', '-')}`}
              searchPlaceholder={`Search ${tab.label.toLowerCase()}…`}
              emptyTitle={`No ${tab.label.toLowerCase()} yet`}
              emptyText="Records appear here as soon as they exist. For a demo, run scripts/load-demo-data.ps1."
            />
          )}
        </div>
      </section>

      <Drawer
        open={open}
        onClose={close}
        title={selected ? String(selected[tab.titleKey] ?? tab.label) : tab.label}
        subtitle={selected && tab.subtitleKey ? renderCell({ key: tab.subtitleKey, header: '', type: tab.columns.find((c) => c.key === tab.subtitleKey)?.type }, selected) : module.label}
      >
        {selected && (
          <dl className="detail-list">
            {tab.columns.map((c) => (
              <div key={c.key} className="detail-row">
                <dt>{c.header}</dt>
                <dd>{renderCell(c, selected) ?? fmt.empty}</dd>
              </div>
            ))}
          </dl>
        )}
      </Drawer>
    </>
  );
}
