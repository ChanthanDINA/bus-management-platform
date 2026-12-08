import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { useToast } from '../../components/Toast';
import { EmptyState } from '../../components/EmptyState';
import { Skeleton } from '../../components/Skeleton';
import { ICON } from '../../lib/ui';
import { portal, type Seat, type TripDetail } from '../api';
import { useAuth } from '../auth';
import { SeatMap } from '../components/SeatMap';
import { go } from '../router';
import { money, t } from '../time';
import { ArrowLeft, ArrowRight, BusFront, Clock, Loader2, MapPin, Ticket, UserRound } from './icons';

const MAX = 6;

export function SeatSelect({ tripId, wanted }: { tripId: string; wanted: number }) {
  const [trip, setTrip] = useState<TripDetail | null>(null);
  const [error, setError] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [step, setStep] = useState<'seats' | 'travellers'>('seats');
  const [travellers, setTravellers] = useState<Record<string, { name: string; phone: string }>>({});
  const [busy, setBusy] = useState(false);
  const { requireAuth, profile } = useAuth();
  const notify = useToast();

  const load = useCallback(() => portal.trip(tripId).then(setTrip).catch((e: Error) => setError(e.message)), [tripId]);
  useEffect(() => { void load(); }, [load]);

  const target = Math.min(wanted || 1, MAX);
  const toggle = (seat: Seat) => {
    setSelected((cur) => {
      if (cur.includes(seat.id)) return cur.filter((id) => id !== seat.id);
      if (cur.length >= MAX) { notify('info', `Up to ${MAX} seats per booking`); return cur; }
      return [...cur, seat.id];
    });
  };

  async function toTravellers() {
    if (!(await requireAuth('Sign in or create an account to book. It only takes a moment.'))) return;
    setTravellers((cur) => {
      const next = { ...cur };
      selected.forEach((id, i) => { next[id] ??= { name: i === 0 ? profile?.full_name ?? '' : '', phone: i === 0 ? profile?.phone ?? '' : '' }; });
      return next;
    });
    setStep('travellers');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  // Fill the lead traveller from the profile once it arrives after signing in.
  useEffect(() => {
    if (!profile || !selected[0]) return;
    setTravellers((cur) => {
      const first = cur[selected[0]!];
      return first && !first.name ? { ...cur, [selected[0]!]: { name: profile.full_name, phone: profile.phone ?? '' } } : cur;
    });
  }, [profile, selected]);

  async function hold(e: FormEvent) {
    e.preventDefault();
    if (!trip) return;
    setBusy(true);
    try {
      const booking = await portal.createBooking(trip.id, selected.map((id) => ({
        seat_id: id, traveller_name: travellers[id]!.name.trim(), traveller_phone: travellers[id]!.phone.trim() || undefined,
      })));
      go(`booking/${booking.id}/pay`);
    } catch (x) {
      notify('error', 'Could not hold your seats', (x as Error).message);
      setStep('seats'); setSelected([]); void load();
    } finally {
      setBusy(false);
    }
  }

  if (error) return <div className="bk-page"><EmptyState icon={BusFront} title="Trip not found" description={error} /></div>;
  if (!trip) return <div className="bk-page"><Skeleton height={420} /></div>;

  const seatById = new Map(trip.seats.map((s) => [s.id, s]));
  const total = Number(trip.base_fare) * selected.length;
  const free = trip.seats.filter((s) => s.status === 'available').length;

  return (
    <div className="bk-page">
      <button type="button" className="btn btn-link back" onClick={() => (step === 'travellers' ? setStep('seats') : window.history.back())}>
        <ArrowLeft size={ICON.sm} /> {step === 'travellers' ? 'Back to seats' : 'Back to results'}
      </button>

      <ol className="steps" aria-label="Booking steps">
        <li className="done">Choose bus</li>
        <li className={step === 'seats' ? 'on' : 'done'}>Seats</li>
        <li className={step === 'travellers' ? 'on' : ''}>Travellers</li>
        <li>Payment</li>
      </ol>

      <div className="checkout">
        <div className="checkout-main">
          {!trip.bookable ? (
            <EmptyState icon={BusFront} title="This departure is closed for booking" description="Please choose another departure." />
          ) : step === 'seats' ? (
            <section className="card panel">
              <div className="seat-head">
                <div><h2>Choose your seats</h2><p className="muted">{free} of {trip.seats.length} seats free · select {target} {target === 1 ? 'seat' : 'seats'}</p></div>
                <ul className="seat-legend">
                  <li><span className="seat-key available" /> Free</li>
                  <li><span className="seat-key selected" /> Yours</li>
                  <li><span className="seat-key taken" /> Taken</li>
                </ul>
              </div>
              <SeatMap seats={trip.seats} busType={trip.bus_type_code} selected={selected} onToggle={toggle} />
            </section>
          ) : (
            <form className="card panel" onSubmit={hold} id="traveller-form">
              <h2>Who is travelling?</h2>
              <p className="muted">Each seat gets its own e-ticket in the traveller’s name. Bring ID matching the name.</p>
              <div className="traveller-list">
                {selected.map((id, i) => (
                  <fieldset key={id} className="traveller" style={{ animationDelay: `${i * 60}ms` }}>
                    <legend><span className="seat-chip">Seat {seatById.get(id)?.seat_number.replace(/^S/, '')}</span> Traveller {i + 1}{i === 0 ? ' (lead)' : ''}</legend>
                    <label className="field">
                      <span>Full name</span>
                      <div className="input"><UserRound size={ICON.sm} />
                        <input required minLength={2} value={travellers[id]?.name ?? ''} autoComplete={i === 0 ? 'name' : 'off'}
                          onChange={(e) => setTravellers({ ...travellers, [id]: { ...travellers[id]!, name: e.target.value } })} />
                      </div>
                    </label>
                    <label className="field">
                      <span>Mobile {i === 0 ? '' : '(optional)'}</span>
                      <div className="input">
                        <input required={i === 0} value={travellers[id]?.phone ?? ''} placeholder="+855 …" autoComplete={i === 0 ? 'tel' : 'off'}
                          onChange={(e) => setTravellers({ ...travellers, [id]: { ...travellers[id]!, phone: e.target.value } })} />
                      </div>
                    </label>
                  </fieldset>
                ))}
              </div>
            </form>
          )}
        </div>

        <aside className="checkout-side">
          <div className="card summary">
            <h3>{trip.origin_province} → {trip.destination_province}</h3>
            <p className="muted">{t.longDay(trip.departure_at)}</p>
            <div className="summary-timeline">
              <div><b>{t.time(trip.departure_at)}</b><span><MapPin size={ICON.xs} /> {trip.origin_name}</span></div>
              <div className="summary-mid"><Clock size={ICON.xs} /> {t.duration(t.minutesBetween(trip.departure_at, trip.expected_arrival_at))} · {trip.bus_type_name}</div>
              <div><b>{t.time(trip.expected_arrival_at)}</b><span><MapPin size={ICON.xs} /> {trip.destination_name}</span></div>
            </div>
            <div className="summary-seats">
              {selected.length ? selected.map((id) => (
                <span key={id} className="seat-chip pop">{seatById.get(id)?.seat_number.replace(/^S/, 'Seat ')}</span>
              )) : <span className="muted">No seats selected yet</span>}
            </div>
            <div className="summary-total">
              <span>{selected.length} × {money(trip.base_fare, trip.currency)}</span>
              <b>{money(total, trip.currency)}</b>
            </div>
            {step === 'seats' ? (
              <button type="button" className="btn btn-primary btn-block" disabled={!selected.length || !trip.bookable} onClick={() => void toTravellers()}>
                Continue <ArrowRight size={ICON.sm} />
              </button>
            ) : (
              <button type="submit" form="traveller-form" className="btn btn-primary btn-block" disabled={busy}>
                {busy ? <><Loader2 size={ICON.sm} className="spin" /> Holding seats…</> : <><Ticket size={ICON.sm} /> Hold seats & pay</>}
              </button>
            )}
            <p className="summary-note">Seats are held for {trip.hold_minutes} minutes while you pay.</p>
          </div>
        </aside>
      </div>
    </div>
  );
}
