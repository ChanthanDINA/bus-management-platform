import { Info, Loader2, Search, Ticket, TicketX } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { EmptyState } from '../components/EmptyState';
import { StatusBadge } from '../components/StatusBadge';
import { request } from '../lib/api';
import { fmt } from '../lib/format';
import type { Booking, Lookups, OpsData } from '../lib/types';
import { ICON } from '../lib/ui';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function Bookings({ data, lookups }: { data: OpsData; lookups: Lookups }) {
  const [id, setId] = useState('');
  const [state, setState] = useState<{ status: 'idle' | 'loading' | 'error' | 'done'; booking?: Booking; error?: string }>({ status: 'idle' });
  const valid = UUID.test(id.trim());

  async function lookup(e: FormEvent) {
    e.preventDefault();
    if (!valid) return;
    setState({ status: 'loading' });
    try {
      const booking = await request<Booking>(`/bookings/${id.trim()}`);
      setState({ status: 'done', booking });
    } catch (x) {
      setState({ status: 'error', error: (x as Error).message });
    }
  }

  const b = state.booking;
  const trip = b ? data.trips.find((t) => t.id === b.trip_id) : undefined;
  const route = trip ? lookups.routes.get(trip.route_id) : undefined;

  return (
    <section className="card panel">
      <div className="panel-head">
        <div className="panel-title">
          <span className="icon-tile"><Ticket size={ICON.md} /></span>
          <div><h2>Booking lookup</h2><p>Retrieve a booking, its seat allocation and hold status</p></div>
        </div>
      </div>

      <form className="lookup" onSubmit={lookup}>
        <label className="search grow">
          <Search size={ICON.sm} />
          <input value={id} onChange={(e) => setId(e.target.value)} placeholder="Booking ID, e.g. 3f2b8c1e-…" aria-label="Booking ID" spellCheck={false} />
        </label>
        <button className="btn btn-primary" disabled={!valid || state.status === 'loading'}>
          {state.status === 'loading' ? <Loader2 size={ICON.sm} className="spin" /> : <Search size={ICON.sm} />} Look up
        </button>
      </form>
      {id && !valid && <p className="field-hint text-warning">Enter a full booking UUID.</p>}

      <div className="lookup-result">
        {state.status === 'idle' && (
          <EmptyState icon={Ticket} title="Search for a booking" description="Paste a booking ID to see its status, seat and fare." />
        )}
        {state.status === 'error' && (
          <EmptyState icon={TicketX} title="Booking not found" description={state.error} />
        )}
        {state.status === 'done' && b && (
          <div className="booking-card fade-in">
            <div className="booking-head">
              <div>
                <span className="eyebrow">Booking</span>
                <h3 className="mono">{b.booking_number}</h3>
              </div>
              <StatusBadge status={b.booking_status} />
            </div>
            <dl className="detail-grid">
              <div><dt>Trip</dt><dd className="mono">{trip?.trip_number ?? fmt.empty}</dd></div>
              <div><dt>Route</dt><dd>{route?.route_name ?? fmt.empty}</dd></div>
              <div><dt>Departure</dt><dd>{fmt.dateTime(trip?.departure_at)}</dd></div>
              <div><dt>Amount</dt><dd>{fmt.money(b.total_amount, b.currency)}</dd></div>
              <div><dt>Seat status</dt><dd>{b.seat_status ? <StatusBadge status={b.seat_status} /> : fmt.empty}</dd></div>
              <div><dt>Hold expires</dt><dd>{fmt.dateTime(b.hold_expires_at)}</dd></div>
            </dl>
          </div>
        )}
      </div>

      <div className="alert alert-info">
        <Info size={ICON.sm} />
        <span>Bookings are created through the API (<code>POST /api/v1/bookings</code>). Booking search, payment and cancellation workflows are planned for the next release.</span>
      </div>
    </section>
  );
}
