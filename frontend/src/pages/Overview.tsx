import { ArrowRight, CalendarClock, CalendarDays, LayoutGrid, PieChart, Route, Truck, Users, type LucideIcon } from 'lucide-react';
import { useMemo, type CSSProperties, type ReactNode } from 'react';
import { DataTable } from '../components/DataTable';
import { EmptyState } from '../components/EmptyState';
import { MetricCard } from '../components/MetricCard';
import { Skeleton } from '../components/Skeleton';
import { StatusBadge } from '../components/StatusBadge';
import { ENTITIES } from '../config/entities';
import { MODULES, type Kpis } from '../config/modules';
import { fmt, statusTone, type Tone } from '../lib/format';
import type { CurrentUser, Lookups, OpsData, ViewId } from '../lib/types';
import { ICON } from '../lib/ui';

interface Props {
  data: OpsData;
  lookups: Lookups;
  loading: boolean;
  user: CurrentUser | null;
  kpis: Kpis;
  onNavigate: (view: ViewId) => void;
}

const DAY_MS = 864e5;

function greeting() {
  const h = new Date().getHours();
  return h < 12 ? 'Good morning' : h < 18 ? 'Good afternoon' : 'Good evening';
}

function countBy<T>(rows: T[], pick: (row: T) => string) {
  const counts = new Map<string, number>();
  rows.forEach((r) => counts.set(pick(r), (counts.get(pick(r)) ?? 0) + 1));
  return [...counts.entries()]
    .map(([label, count]) => ({ label, count, tone: statusTone(label) }))
    .sort((a, b) => b.count - a.count);
}

export function Overview({ data, lookups, loading, user, kpis, onNavigate }: Props) {

  const stats = useMemo(() => {
    const now = Date.now();
    const upcoming = data.trips
      .filter((t) => new Date(t.departure_at).getTime() >= now)
      .sort((a, b) => a.departure_at.localeCompare(b.departure_at));
    const endOfDay = new Date(); endOfDay.setHours(23, 59, 59, 999);
    return {
      upcoming,
      today: upcoming.filter((t) => new Date(t.departure_at) <= endOfDay).length,
      available: data.buses.filter((b) => b.status === 'AVAILABLE').length,
      activeDrivers: data.drivers.filter((d) => d.employment_status === 'ACTIVE').length,
      expiring: data.drivers.filter((d) => d.license_expiry && new Date(d.license_expiry).getTime() - now < 60 * DAY_MS).length,
      activeRoutes: data.routes.filter((r) => r.status === 'ACTIVE').length,
      fleetStatus: countBy(data.buses, (b) => b.status),
      tripStatus: countBy(data.trips, (t) => t.trip_status),
    };
  }, [data]);

  const tripColumns = useMemo(() => ENTITIES.trips.columns(lookups), [lookups]);
  const firstName = (user?.full_name || user?.username || '').split(' ')[0];
  const today = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(new Date());

  return (
    <>
      <section className="hero card">
        <div>
          <span className="eyebrow">{today}</span>
          <h2>{greeting()}{firstName ? `, ${firstName}` : ''}</h2>
          <p>Here is the current state of the intercity network. Select any metric to drill into its records.</p>
        </div>
        <button type="button" className="btn btn-primary" onClick={() => onNavigate('trips')}>
          <CalendarDays size={ICON.sm} /> View trip schedule
        </button>
      </section>

      <section className="metrics">
        <MetricCard index={0} loading={loading} icon={CalendarClock} label="Upcoming departures" value={stats.upcoming.length}
          hint={`${stats.today} departing today`} onClick={() => onNavigate('trips')} />
        <MetricCard index={1} loading={loading} icon={Truck} label="Fleet available" value={stats.available}
          hint={`of ${data.buses.length} vehicles`} onClick={() => onNavigate('fleet')} />
        <MetricCard index={2} loading={loading} icon={Users} label="Active drivers" value={stats.activeDrivers}
          hint={stats.expiring ? <span className="text-warning">{stats.expiring} licence(s) expiring within 60 days</span> : 'All licences current'}
          onClick={() => onNavigate('drivers')} />
        <MetricCard index={3} loading={loading} icon={Route} label="Active routes" value={stats.activeRoutes}
          hint={`across ${data.stations.length} stations`} onClick={() => onNavigate('routes')} />
      </section>

      <section className="card panel stagger" style={{ '--i': 4 } as CSSProperties}>
        <PanelHead icon={LayoutGrid} title="Operational modules" text="Ten modules covering every part of the operation" />
        <div className="module-grid">
          {MODULES.map((m, i) => {
            const Icon = m.icon;
            const attention = m.badgeKpi ? Number(kpis[m.badgeKpi] ?? 0) : 0;
            return (
              <button key={m.id} type="button" className="module-tile" style={{ '--i': i } as CSSProperties} onClick={() => onNavigate(m.id)}>
                <span className="module-num">{String(m.number).padStart(2, '0')}</span>
                <span className="icon-tile"><Icon size={ICON.md} /></span>
                <b>{m.label}</b>
                <small>{m.description}</small>
                {attention > 0 && <span className="module-alert">{attention} need attention</span>}
                <ArrowRight size={ICON.sm} className="module-go" />
              </button>
            );
          })}
        </div>
      </section>

      <section className="grid-2">
        <div className="card panel stagger" style={{ '--i': 4 } as CSSProperties}>
          <PanelHead icon={CalendarClock} title="Next departures" text="Upcoming trips in departure order"
            action={<button type="button" className="btn btn-link" onClick={() => onNavigate('trips')}>View all <ArrowRight size={ICON.xs} /></button>} />
          {loading ? (
            <div className="list">{Array.from({ length: 4 }, (_, i) => <div key={i} className="list-row"><Skeleton height={36} /></div>)}</div>
          ) : !stats.upcoming.length ? (
            <EmptyState compact icon={CalendarClock} title="No upcoming departures" description="Newly scheduled trips will appear here." />
          ) : (
            <ul className="list">
              {stats.upcoming.slice(0, 5).map((t) => {
                const route = lookups.routes.get(t.route_id);
                return (
                  <li key={t.id} className="list-row departure">
                    <div className="time-block">
                      <b>{fmt.time(t.departure_at)}</b>
                      <small>{fmt.date(t.departure_at)}</small>
                    </div>
                    <div className="cell-stack grow">
                      <span><b className="mono">{t.trip_number}</b> · {route?.route_name ?? 'Unknown route'}</span>
                      <small>Bus {lookups.buses.get(t.bus_id)?.bus_code ?? fmt.empty} · arrives {fmt.time(t.expected_arrival_at)}</small>
                    </div>
                    <StatusBadge status={t.trip_status} />
                  </li>
                );
              })}
            </ul>
          )}
        </div>

        <div className="card panel stagger" style={{ '--i': 5 } as CSSProperties}>
          <PanelHead icon={PieChart} title="Status breakdown" text="Distribution across fleet and trips" />
          <Distribution title="Fleet" rows={stats.fleetStatus} loading={loading} />
          <Distribution title="Trips" rows={stats.tripStatus} loading={loading} />
        </div>
      </section>

      <section className="card panel stagger" style={{ '--i': 6 } as CSSProperties}>
        <PanelHead icon={CalendarDays} title="Recent trips" text="Latest trips returned by the operations API"
          action={<button type="button" className="btn btn-link" onClick={() => onNavigate('trips')}>Open directory <ArrowRight size={ICON.xs} /></button>} />
        <DataTable rows={data.trips} columns={tripColumns} loading={loading} pageSize={6} searchable={false}
          emptyTitle="No trips scheduled" emptyText="Create trips through the API to populate the schedule." />
      </section>
    </>
  );
}

function PanelHead({ icon: Icon, title, text, action }: { icon: LucideIcon; title: string; text: string; action?: ReactNode }) {
  return (
    <div className="panel-head">
      <div className="panel-title">
        <span className="icon-tile"><Icon size={ICON.md} /></span>
        <div><h2>{title}</h2><p>{text}</p></div>
      </div>
      {action}
    </div>
  );
}

function Distribution({ title, rows, loading }: { title: string; rows: { label: string; count: number; tone: Tone }[]; loading: boolean }) {
  const total = rows.reduce((s, r) => s + r.count, 0);
  return (
    <div className="distribution">
      <div className="distribution-head"><b>{title}</b><span>{loading ? '' : `${total} total`}</span></div>
      {loading ? <Skeleton height={8} /> : !total ? <p className="muted small">No records</p> : (
        <>
          <div className="stack-bar" role="img" aria-label={rows.map((r) => `${fmt.label(r.label)}: ${r.count}`).join(', ')}>
            {rows.map((r) => <span key={r.label} className={`seg tone-${r.tone}`} style={{ flexGrow: r.count }} />)}
          </div>
          <ul className="legend">
            {rows.map((r) => (
              <li key={r.label}>
                <span className={`legend-dot tone-${r.tone}`} />
                {fmt.label(r.label)}
                <b>{r.count}</b>
                <small>{Math.round((r.count / total) * 100)}%</small>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
