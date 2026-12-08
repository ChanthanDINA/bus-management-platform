import { useEffect, useState, type CSSProperties } from 'react';
import { EmptyState } from '../../components/EmptyState';
import { Skeleton } from '../../components/Skeleton';
import { ICON } from '../../lib/ui';
import { portal, type TripSummary } from '../api';
import { go } from '../router';
import { money, t } from '../time';
import { ArrowRight, BusFront, Clock, Search, Users } from './icons';
import { SearchForm, type SearchParams } from './Home';

export function Results({ params }: { params: SearchParams }) {
  const [trips, setTrips] = useState<TripSummary[] | null>(null);
  const [error, setError] = useState('');
  const today = t.isoDate();

  useEffect(() => {
    setTrips(null); setError('');
    portal.search(params.origin, params.destination, params.date, params.seats).then(setTrips).catch((e: Error) => setError(e.message));
  }, [params.origin, params.destination, params.date, params.seats]);

  const days = [-2, -1, 0, 1, 2].map((n) => t.addDays(params.date, n)).filter((d) => d >= today);
  const first = trips?.[0];

  return (
    <div className="bk-page">
      <SearchForm initial={params} compact key={`${params.origin}-${params.destination}-${params.date}-${params.seats}`} />

      <div className="date-strip" role="tablist" aria-label="Travel date">
        {days.map((d) => (
          <button key={d} type="button" role="tab" aria-selected={d === params.date} className={d === params.date ? 'on' : ''}
            onClick={() => go('results', { ...params, date: d })}>
            {t.dayLabel(d)}
          </button>
        ))}
      </div>

      <div className="results-head">
        <h1>{first ? `${first.origin_province} → ${first.destination_province}` : 'Available buses'}</h1>
        <p>{t.dayLabel(params.date)} · {params.seats} passenger{params.seats > 1 ? 's' : ''}{trips ? ` · ${trips.length} departure${trips.length === 1 ? '' : 's'}` : ''}</p>
      </div>

      {error ? (
        <EmptyState icon={Search} title="Search failed" description={error} />
      ) : trips === null ? (
        <div className="trip-list">{[0, 1, 2].map((i) => <div key={i} className="trip-card"><Skeleton height={64} /></div>)}</div>
      ) : trips.length === 0 ? (
        <EmptyState
          icon={BusFront}
          title="No buses with enough free seats on this day"
          description="Try another date from the strip above, or fewer passengers."
          action={days.find((d) => d > params.date) && (
            <button type="button" className="btn btn-secondary" onClick={() => go('results', { ...params, date: t.addDays(params.date, 1) })}>
              Try {t.dayLabel(t.addDays(params.date, 1))}
            </button>
          )}
        />
      ) : (
        <div className="trip-list">
          {trips.map((trip, i) => {
            const few = trip.seats_available <= 5;
            return (
              <article key={trip.id} className="trip-card" style={{ '--i': i } as CSSProperties}>
                <div className="tc-times">
                  <div className="tc-point"><b>{t.time(trip.departure_at)}</b><span>{trip.origin_name}</span></div>
                  <div className="tc-journey">
                    <span className="tc-duration"><Clock size={ICON.xs} /> {t.duration(t.minutesBetween(trip.departure_at, trip.expected_arrival_at))}</span>
                    <span className="tc-line"><span className="tc-bus"><BusFront size={12} /></span></span>
                    <span className="tc-direct">Direct</span>
                  </div>
                  <div className="tc-point end"><b>{t.time(trip.expected_arrival_at)}</b><span>{trip.destination_name}</span></div>
                </div>
                <div className="tc-meta">
                  <span className="tc-type">{trip.bus_type_name ?? 'Coach'}</span>
                  <span className={few ? 'tc-seats few' : 'tc-seats'}><Users size={ICON.xs} /> {few ? `Only ${trip.seats_available} left` : `${trip.seats_available} seats left`}</span>
                </div>
                <div className="tc-buy">
                  <div className="tc-price"><b>{money(trip.base_fare, trip.currency)}</b><small>per seat</small></div>
                  <button type="button" className="btn btn-primary" onClick={() => go(`trip/${trip.id}`, { seats: params.seats })}>
                    Select seats <ArrowRight size={ICON.sm} />
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
