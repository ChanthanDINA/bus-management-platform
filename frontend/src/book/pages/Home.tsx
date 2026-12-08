import { ArrowLeftRight, ArmchairIcon, BadgeCheck, CalendarDays, Clock, MapPin, Minus, Plus, Search, ShieldCheck, Ticket, Undo2, Users } from './icons';
import { useEffect, useMemo, useState, type CSSProperties, type FormEvent } from 'react';
import { BusScene } from '../../components/login/BusScene';
import { ICON } from '../../lib/ui';
import { portal, type RouteInfo, type Station } from '../api';
import { go } from '../router';
import { money, t } from '../time';

export interface SearchParams { origin: string; destination: string; date: string; seats: number }

export function SearchForm({ initial, compact = false }: { initial?: Partial<SearchParams>; compact?: boolean }) {
  const [stations, setStations] = useState<Station[]>([]);
  const [routes, setRoutes] = useState<RouteInfo[]>([]);
  const [form, setForm] = useState<SearchParams>({ origin: '', destination: '', date: t.isoDate(), seats: 1, ...initial });
  const [swap, setSwap] = useState(0);

  useEffect(() => {
    void Promise.all([portal.stations(), portal.routes()]).then(([s, r]) => {
      setStations(s); setRoutes(r);
      setForm((f) => (f.origin ? f : { ...f, origin: r[0]?.origin_station_id ?? '', destination: r[0]?.destination_station_id ?? '' }));
    });
  }, []);

  const destinations = useMemo(() => {
    const ids = new Set(routes.filter((r) => r.origin_station_id === form.origin).map((r) => r.destination_station_id));
    return stations.filter((s) => ids.has(s.id));
  }, [routes, stations, form.origin]);
  const origins = useMemo(() => {
    const ids = new Set(routes.map((r) => r.origin_station_id));
    return stations.filter((s) => ids.has(s.id));
  }, [routes, stations]);

  useEffect(() => {
    if (destinations.length && !destinations.some((d) => d.id === form.destination)) setForm((f) => ({ ...f, destination: destinations[0]!.id }));
  }, [destinations, form.destination]);

  const canSwap = routes.some((r) => r.origin_station_id === form.destination && r.destination_station_id === form.origin);
  const submit = (e: FormEvent) => { e.preventDefault(); if (form.origin && form.destination) go('results', { ...form }); };

  return (
    <form className={`search-card ${compact ? 'compact' : ''}`} onSubmit={submit}>
      <label className="sf-field">
        <span>From</span>
        <div className="sf-input"><MapPin size={ICON.sm} />
          <select value={form.origin} onChange={(e) => setForm({ ...form, origin: e.target.value })} aria-label="From">
            {origins.map((s) => <option key={s.id} value={s.id}>{s.station_name}</option>)}
          </select>
        </div>
      </label>
      <button type="button" className={`sf-swap ${swap ? 'spun' : ''}`} key={swap} title={canSwap ? 'Swap' : 'No return route'} disabled={!canSwap}
        onClick={() => { setForm({ ...form, origin: form.destination, destination: form.origin }); setSwap((n) => n + 1); }}>
        <ArrowLeftRight size={ICON.sm} />
      </button>
      <label className="sf-field">
        <span>To</span>
        <div className="sf-input"><MapPin size={ICON.sm} />
          <select value={form.destination} onChange={(e) => setForm({ ...form, destination: e.target.value })} aria-label="To">
            {destinations.map((s) => <option key={s.id} value={s.id}>{s.station_name}</option>)}
          </select>
        </div>
      </label>
      <label className="sf-field">
        <span>Date</span>
        <div className="sf-input"><CalendarDays size={ICON.sm} />
          <input type="date" value={form.date} min={t.isoDate()} max={t.addDays(t.isoDate(), 60)} onChange={(e) => setForm({ ...form, date: e.target.value })} required />
        </div>
      </label>
      <div className="sf-field">
        <span>Passengers</span>
        <div className="sf-input stepper"><Users size={ICON.sm} />
          <button type="button" aria-label="Fewer passengers" disabled={form.seats <= 1} onClick={() => setForm({ ...form, seats: form.seats - 1 })}><Minus size={ICON.xs} /></button>
          <b aria-live="polite">{form.seats}</b>
          <button type="button" aria-label="More passengers" disabled={form.seats >= 6} onClick={() => setForm({ ...form, seats: form.seats + 1 })}><Plus size={ICON.xs} /></button>
        </div>
      </div>
      <button className="btn btn-primary sf-submit"><Search size={ICON.sm} /> Search buses</button>
    </form>
  );
}

const PERKS = [
  { icon: ArmchairIcon, title: 'Pick your seat', text: 'See the bus layout and choose exactly where you sit.' },
  { icon: Ticket, title: 'Instant e-ticket', text: 'Every traveller gets their own ticket number straight away.' },
  { icon: Undo2, title: 'Flexible cancellation', text: 'Cancel online; refunds follow the published policy.' },
  { icon: ShieldCheck, title: 'Licensed operator', text: 'Inspected coaches and trained, licensed drivers.' },
];

export function Home() {
  const [routes, setRoutes] = useState<RouteInfo[]>([]);
  useEffect(() => { void portal.routes().then(setRoutes); }, []);

  return (
    <>
      <section className="bk-hero">
        <div className="bk-hero-inner">
          <span className="eyebrow on-dark">Intercity buses across Cambodia</span>
          <h1>Your seat is waiting. <span className="accent">Book in a minute.</span></h1>
          <p>Compare departures, choose your seat on the bus plan and get your e-ticket instantly.</p>
          <SearchForm />
        </div>
        <BusScene />
      </section>

      <section className="bk-section">
        <div className="bk-section-head"><h2>Popular routes</h2><p>Fares are per seat, one way.</p></div>
        <div className="route-grid">
          {routes.map((r, i) => (
            <button key={r.id} type="button" className="route-card" style={{ '--i': i } as CSSProperties}
              onClick={() => go('results', { origin: r.origin_station_id, destination: r.destination_station_id, date: t.isoDate(), seats: 1 })}>
              <div className="route-card-top">
                <span className="route-city">{r.origin_province}</span>
                <span className="route-line"><span className="route-dot" /><span className="route-dash" /><span className="route-dot end" /></span>
                <span className="route-city">{r.destination_province}</span>
              </div>
              <div className="route-card-meta">
                <span><Clock size={ICON.xs} /> {t.duration(r.duration_minutes)}</span>
                <span><MapPin size={ICON.xs} /> {Math.round(Number(r.distance_km))} km</span>
              </div>
              <div className="route-card-price"><small>from</small> <b>{money(r.base_fare, r.currency)}</b></div>
            </button>
          ))}
        </div>
      </section>

      <section className="bk-section">
        <div className="perk-grid">
          {PERKS.map(({ icon: Icon, title, text }) => (
            <div key={title} className="perk">
              <span className="icon-tile"><Icon size={ICON.md} /></span>
              <div><b>{title}</b><p>{text}</p></div>
            </div>
          ))}
        </div>
        <p className="bk-trust"><BadgeCheck size={ICON.sm} /> Prices include all taxes and fees. No booking charge.</p>
      </section>
    </>
  );
}
