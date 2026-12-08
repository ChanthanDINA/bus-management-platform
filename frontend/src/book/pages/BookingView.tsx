import { useEffect, useState } from 'react';
import { EmptyState } from '../../components/EmptyState';
import { Skeleton } from '../../components/Skeleton';
import { StatusBadge } from '../../components/StatusBadge';
import { useToast } from '../../components/Toast';
import { ICON } from '../../lib/ui';
import { portal, type BookingDetail } from '../api';
import { useAuth } from '../auth';
import { Modal } from '../components/Modal';
import { go } from '../router';
import { money, t } from '../time';
import { ArrowLeft, Ban, BusFront, CircleCheck, Clock, Loader2, MapPin, PartyPopper, TicketX, Undo2 } from './icons';

export function BookingView({ bookingId }: { bookingId: string }) {
  const [booking, setBooking] = useState<BookingDetail | null>(null);
  const [error, setError] = useState('');
  const [confirm, setConfirm] = useState(false);
  const [busy, setBusy] = useState(false);
  const [celebrate] = useState(() => sessionStorage.getItem('bmp_just_booked') === bookingId);
  const notify = useToast();
  const { reloadProfile } = useAuth();

  useEffect(() => { sessionStorage.removeItem('bmp_just_booked'); }, []);
  useEffect(() => { portal.booking(bookingId).then(setBooking).catch((e: Error) => setError(e.message)); }, [bookingId]);

  if (error) return <div className="bk-page"><EmptyState icon={TicketX} title="Booking not found" description={error} /></div>;
  if (!booking) return <div className="bk-page"><Skeleton height={420} /></div>;

  const { trip, cancellation } = booking;
  const status = booking.booking_status;

  async function cancel() {
    setBusy(true);
    try {
      const done = await portal.cancel(booking!.id);
      setBooking(done); setConfirm(false);
      notify('success', 'Booking cancelled', Number(done.payment?.refunded ?? 0) > 0 ? `${money(done.payment!.refunded, done.currency)} will be refunded.` : 'Your seats have been released.');
      void reloadProfile();
    } catch (x) {
      notify('error', 'Could not cancel', (x as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="bk-page narrow">
      <button type="button" className="btn btn-link back" onClick={() => go('trips')}><ArrowLeft size={ICON.sm} /> My trips</button>

      {celebrate && status === 'CONFIRMED' && (
        <div className="success-banner">
          <span className="success-icon"><PartyPopper size={ICON.lg} /></span>
          <div><b>You’re booked!</b><span>Your e-tickets are below. Show the ticket number when boarding.</span></div>
        </div>
      )}

      <section className="card panel booking-head-card">
        <div className="bh-top">
          <div><span className="eyebrow">Booking</span><h1 className="mono">{booking.booking_number}</h1></div>
          <StatusBadge status={status} />
        </div>
        <div className="bh-route">
          <div><b>{t.time(trip.departure_at)}</b><span>{trip.origin_name}</span></div>
          <div className="bh-line"><Clock size={ICON.xs} /> {t.duration(t.minutesBetween(trip.departure_at, trip.expected_arrival_at))}<span /></div>
          <div className="end"><b>{t.time(trip.expected_arrival_at)}</b><span>{trip.destination_name}</span></div>
        </div>
        <p className="muted bh-date"><BusFront size={ICON.xs} /> {t.longDay(trip.departure_at)} · {trip.bus_type_name} · Trip {trip.trip_number}</p>
        {status === 'PENDING' && (
          <button type="button" className="btn btn-primary" onClick={() => go(`booking/${booking.id}/pay`)}>Complete payment</button>
        )}
      </section>

      <section className="bk-subsection">
        <h2>Travellers & e-tickets</h2>
        <p className="muted">Passenger manifest for this booking: one ticket per seat.</p>
        <div className="ticket-list">
          {booking.travellers.map((x, i) => (
            <article key={x.id} className={`eticket ${x.ticket_status === 'ISSUED' || x.ticket_status === 'USED' ? '' : 'void'}`} style={{ animationDelay: `${i * 80}ms` }}>
              <div className="et-main">
                <span className="et-label">Passenger</span>
                <b className="et-name">{x.traveller_name}</b>
                <span className="et-route"><MapPin size={ICON.xs} /> {trip.origin_province} → {trip.destination_province} · {t.day(trip.departure_at)} {t.time(trip.departure_at)}</span>
                {x.traveller_phone && <span className="et-phone">{x.traveller_phone}</span>}
              </div>
              <div className="et-stub">
                <span className="et-label">Seat</span>
                <b className="et-seat">{x.seat_number.replace(/^S/, '')}</b>
                <span className="et-ticket mono">{x.ticket_number ?? 'Pending payment'}</span>
                {x.ticket_status && <StatusBadge status={x.ticket_status} />}
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="card panel">
        <h2>Payment</h2>
        {booking.payment ? (
          <dl className="pay-facts">
            <div><dt>Total paid</dt><dd>{money(booking.payment.amount, booking.currency)}</dd></div>
            <div><dt>Method</dt><dd>{booking.payment.payment_method}</dd></div>
            <div><dt>Reference</dt><dd className="mono">{booking.payment.payment_reference}</dd></div>
            {Number(booking.payment.refunded) > 0 && <div><dt>Refunded</dt><dd className="text-success">{money(booking.payment.refunded, booking.currency)}</dd></div>}
          </dl>
        ) : <p className="muted">Not paid yet. Total {money(booking.total_amount, booking.currency)}.</p>}
      </section>

      <section className="card panel cancel-card">
        <div className="cancel-row">
          <span className="icon-tile"><Undo2 size={ICON.md} /></span>
          <div>
            <h2>Cancellation</h2>
            <p className="muted">{cancellation.message}</p>
          </div>
          {cancellation.can_cancel && (
            <button type="button" className="btn btn-secondary danger" onClick={() => setConfirm(true)}><Ban size={ICON.sm} /> Cancel booking</button>
          )}
          {status === 'CANCELLED' && <span className="cancel-done"><CircleCheck size={ICON.sm} /> Cancelled</span>}
        </div>
      </section>

      <Modal open={confirm} title="Cancel this booking?" onClose={() => setConfirm(false)}>
        <div className="confirm-body">
          <p>All {booking.travellers.length} ticket{booking.travellers.length > 1 ? 's' : ''} on booking <b className="mono">{booking.booking_number}</b> will be cancelled and the seats released.</p>
          <div className="refund-box">
            <span>Refund</span>
            <b>{money(cancellation.refund_amount, booking.currency)}</b>
            <small>{cancellation.refund_percent ? `${cancellation.refund_percent}% of the amount paid` : 'No refund applies'}</small>
          </div>
          <div className="confirm-actions">
            <button type="button" className="btn btn-secondary" onClick={() => setConfirm(false)}>Keep booking</button>
            <button type="button" className="btn btn-primary danger-solid" disabled={busy} onClick={() => void cancel()}>
              {busy ? <><Loader2 size={ICON.sm} className="spin" /> Cancelling…</> : 'Yes, cancel'}
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
}
