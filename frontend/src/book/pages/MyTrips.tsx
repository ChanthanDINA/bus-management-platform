import { useEffect, useState, type CSSProperties } from 'react';
import { EmptyState } from '../../components/EmptyState';
import { Skeleton } from '../../components/Skeleton';
import { StatusBadge } from '../../components/StatusBadge';
import { ICON } from '../../lib/ui';
import { portal, type BookingSummary } from '../api';
import { go } from '../router';
import { money, t } from '../time';
import { ArrowRight, Search, Ticket } from './icons';

type Tab = 'upcoming' | 'past' | 'cancelled';

export function MyTrips() {
  const [items, setItems] = useState<BookingSummary[] | null>(null);
  const [tab, setTab] = useState<Tab>('upcoming');
  useEffect(() => { void portal.bookings().then(setItems); }, []);

  const now = Date.now();
  const groups: Record<Tab, BookingSummary[]> = { upcoming: [], past: [], cancelled: [] };
  (items ?? []).forEach((b) => {
    if (['CANCELLED', 'EXPIRED'].includes(b.booking_status)) groups.cancelled.push(b);
    else if (new Date(b.expected_arrival_at).getTime() > now) groups.upcoming.push(b);
    else groups.past.push(b);
  });
  groups.upcoming.reverse();
  const list = groups[tab];

  return (
    <div className="bk-page narrow">
      <h1 className="bk-title">My trips</h1>
      <div className="bk-segment wide" role="tablist">
        {(['upcoming', 'past', 'cancelled'] as Tab[]).map((k) => (
          <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>
            {k[0]!.toUpperCase() + k.slice(1)} {items && <span className="count">{groups[k].length}</span>}
          </button>
        ))}
      </div>
      {items === null ? <Skeleton height={200} /> : list.length === 0 ? (
        <EmptyState icon={Ticket} title={tab === 'upcoming' ? 'No upcoming trips' : `No ${tab} trips`}
          description={tab === 'upcoming' ? 'Find a bus and book your next journey.' : undefined}
          action={tab === 'upcoming' ? <button type="button" className="btn btn-primary" onClick={() => go('')}><Search size={ICON.sm} /> Search buses</button> : undefined} />
      ) : (
        <div className="booking-list">
          {list.map((b, i) => (
            <button key={b.id} type="button" className="booking-item" style={{ '--i': i } as CSSProperties} onClick={() => go(`booking/${b.id}`)}>
              <div className="bi-date"><b>{t.day(b.departure_at).split(' ').slice(1).join(' ')}</b><small>{t.day(b.departure_at).split(' ')[0]}</small></div>
              <div className="bi-main">
                <b>{b.origin_name} → {b.destination_name}</b>
                <span>{t.time(b.departure_at)} · {b.seats} seat{b.seats > 1 ? 's' : ''} ({b.seat_numbers.replaceAll('S', '')}) · {b.booking_number}</span>
              </div>
              <div className="bi-side">
                <StatusBadge status={b.booking_status} />
                <b>{money(b.total_amount, b.currency)}</b>
              </div>
              <ArrowRight size={ICON.sm} className="bi-go" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
