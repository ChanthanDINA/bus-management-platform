import { useEffect, useState } from 'react';
import { EmptyState } from '../../components/EmptyState';
import { Skeleton } from '../../components/Skeleton';
import { useToast } from '../../components/Toast';
import { ICON } from '../../lib/ui';
import { portal, type BookingDetail } from '../api';
import { go } from '../router';
import { money, t } from '../time';
import { AlertTriangle, CreditCard, Loader2, ShieldCheck, Smartphone, Timer, TicketX } from './icons';

const METHODS = [
  { id: 'KHQR', label: 'KHQR', text: 'Scan with any Cambodian banking app', icon: Smartphone },
  { id: 'CARD', label: 'Debit or credit card', text: 'Visa, Mastercard, UnionPay', icon: CreditCard },
] as const;

function useCountdown(until: string | null) {
  const [left, setLeft] = useState(() => (until ? new Date(until).getTime() - Date.now() : 0));
  useEffect(() => {
    if (!until) return;
    const id = window.setInterval(() => setLeft(new Date(until).getTime() - Date.now()), 1000);
    return () => window.clearInterval(id);
  }, [until]);
  return Math.max(0, left);
}

export function Payment({ bookingId }: { bookingId: string }) {
  const [booking, setBooking] = useState<BookingDetail | null>(null);
  const [error, setError] = useState('');
  const [method, setMethod] = useState<'KHQR' | 'CARD'>('KHQR');
  const [busy, setBusy] = useState(false);
  const notify = useToast();
  const left = useCountdown(booking?.expires_at ?? null);

  useEffect(() => { portal.booking(bookingId).then(setBooking).catch((e: Error) => setError(e.message)); }, [bookingId]);
  useEffect(() => { if (booking && booking.booking_status !== 'PENDING') go(`booking/${booking.id}`); }, [booking]);

  if (error) return <div className="bk-page"><EmptyState icon={TicketX} title="Booking not found" description={error} /></div>;
  if (!booking) return <div className="bk-page"><Skeleton height={360} /></div>;

  const expired = left <= 0;
  const mm = String(Math.floor(left / 60000)).padStart(2, '0');
  const ss = String(Math.floor((left % 60000) / 1000)).padStart(2, '0');
  const { trip } = booking;

  async function pay() {
    setBusy(true);
    try {
      const done = await portal.pay(booking!.id, method);
      sessionStorage.setItem('bmp_just_booked', done.id);
      go(`booking/${done.id}`);
    } catch (x) {
      notify('error', 'Payment failed', (x as Error).message);
      setBooking(await portal.booking(booking!.id));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="bk-page narrow">
      <ol className="steps" aria-label="Booking steps">
        <li className="done">Choose bus</li><li className="done">Seats</li><li className="done">Travellers</li><li className="on">Payment</li>
      </ol>

      <div className={`hold-timer ${expired ? 'expired' : left < 120000 ? 'urgent' : ''}`} role="timer">
        <Timer size={ICON.md} />
        {expired ? <span>Your seat hold has expired. Please choose your seats again.</span>
          : <span>Seats held for <b>{mm}:{ss}</b>. Complete payment before the timer runs out.</span>}
      </div>

      <section className="card panel">
        <h2>Review and pay</h2>
        <div className="pay-summary">
          <div>
            <b>{trip.origin_province} → {trip.destination_province}</b>
            <span>{t.longDay(trip.departure_at)} · {t.time(trip.departure_at)}–{t.time(trip.expected_arrival_at)}</span>
            <span>{booking.travellers.map((x) => `${x.traveller_name} (seat ${x.seat_number.replace(/^S/, '')})`).join(' · ')}</span>
          </div>
          <div className="pay-total"><small>Total</small><b>{money(booking.total_amount, booking.currency)}</b></div>
        </div>

        <fieldset className="pay-methods">
          <legend>Payment method</legend>
          {METHODS.map(({ id, label, text, icon: Icon }) => (
            <label key={id} className={`pay-method ${method === id ? 'on' : ''}`}>
              <input type="radio" name="method" value={id} checked={method === id} onChange={() => setMethod(id)} />
              <span className="icon-tile"><Icon size={ICON.md} /></span>
              <span><b>{label}</b><small>{text}</small></span>
            </label>
          ))}
        </fieldset>

        <div className="alert alert-info demo-note">
          <AlertTriangle size={ICON.sm} />
          <span><b>Demo payment.</b> No money is taken and no card or bank details are collected. Pressing pay confirms the booking and issues the tickets.</span>
        </div>

        <button type="button" className="btn btn-primary btn-block" disabled={busy || expired} onClick={() => void pay()}>
          {busy ? <><Loader2 size={ICON.sm} className="spin" /> Confirming…</> : <>Pay {money(booking.total_amount, booking.currency)}</>}
        </button>
        {expired && <button type="button" className="btn btn-secondary btn-block" onClick={() => go(`trip/${trip.id}`, { seats: booking.travellers.length })}>Choose seats again</button>}
        <p className="pay-secure"><ShieldCheck size={ICON.xs} /> Booking {booking.booking_number}</p>
      </section>
    </div>
  );
}
