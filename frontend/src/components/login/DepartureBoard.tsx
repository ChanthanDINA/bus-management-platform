import { useEffect, useState } from 'react';

/** Decorative "live" departure board for the login page. Sample data only. */
const DEPARTURES = [
  { time: '07:30', to: 'Siem Reap', bus: 'BUS-101', status: 'On time', tone: 'success' },
  { time: '08:15', to: 'Battambang', bus: 'BUS-104', status: 'Boarding', tone: 'info' },
  { time: '09:00', to: 'Kampot', bus: 'BUS-102', status: 'On time', tone: 'success' },
  { time: '09:45', to: 'Sihanoukville', bus: 'BUS-107', status: 'Delayed', tone: 'warning' },
  { time: '10:30', to: 'Kampong Cham', bus: 'BUS-103', status: 'On time', tone: 'success' },
  { time: '11:10', to: 'Kep', bus: 'BUS-106', status: 'Scheduled', tone: 'neutral' },
] as const;

const VISIBLE = 3;
const ROTATE_MS = 3200;

export function DepartureBoard() {
  const [offset, setOffset] = useState(0);
  const [clock, setClock] = useState(() => new Date());

  useEffect(() => {
    const rotate = window.setInterval(() => setOffset((o) => (o + 1) % DEPARTURES.length), ROTATE_MS);
    const tick = window.setInterval(() => setClock(new Date()), 1000);
    return () => { window.clearInterval(rotate); window.clearInterval(tick); };
  }, []);

  const rows = Array.from({ length: VISIBLE }, (_, i) => DEPARTURES[(offset + i) % DEPARTURES.length]!);
  const time = clock.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });

  return (
    <div className="board" aria-hidden>
      <div className="board-head">
        <span><span className="live-dot" /> Departures · Phnom Penh Central</span>
        <span className="board-clock">{time}<span className="colon-blink">:</span>{String(clock.getSeconds()).padStart(2, '0')}</span>
      </div>
      <div className="board-cols"><span>Time</span><span>Destination</span><span>Coach</span><span>Status</span></div>
      {rows.map((d, i) => (
        <div key={`${d.time}-${offset}`} className="board-row" style={{ animationDelay: `${i * 70}ms` }}>
          <span className="board-time">{d.time}</span>
          <span className="board-dest">{d.to}</span>
          <span className="board-bus">{d.bus}</span>
          <span className={`board-status tone-text-${d.tone}`}>{d.status}</span>
        </div>
      ))}
    </div>
  );
}
