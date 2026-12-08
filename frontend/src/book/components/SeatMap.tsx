import { Accessibility, DoorOpen, UserRound } from 'lucide-react';
import type { Seat } from '../api';
import { ICON } from '../../lib/ui';

interface Props {
  seats: Seat[];
  busType: string | null;
  selected: string[];
  onToggle: (seat: Seat) => void;
}

/**
 * Seat plan drawn from the bus's seat list: 2+2 for standard coaches, 2+1 for VIP and
 * sleeper. A single leftover seat joins the back row (a 5-seat bench), as on real coaches.
 */
function layout(seats: Seat[], perRow: number) {
  const rows: Seat[][] = [];
  for (let i = 0; i < seats.length; i += perRow) rows.push(seats.slice(i, i + perRow));
  const last = rows[rows.length - 1];
  if (rows.length > 1 && last && last.length === 1) rows[rows.length - 2]!.push(...rows.pop()!);
  return rows;
}

export function SeatMap({ seats, busType, selected, onToggle }: Props) {
  const wide = busType === 'VIP' || busType === 'SLP';
  const perRow = wide ? 3 : 4;
  const left = 2;
  const rows = layout(seats, perRow);

  const seatButton = (s: Seat, i: number) => {
    const isSelected = selected.includes(s.id);
    const disabled = s.status !== 'available';
    return (
      <button
        key={s.id}
        type="button"
        className={`seat ${s.status} ${isSelected ? 'selected' : ''} ${s.seat_type === 'SLEEPER' ? 'sleeper' : ''}`}
        style={{ animationDelay: `${Math.min(i, 40) * 12}ms` }}
        disabled={disabled}
        aria-pressed={isSelected}
        aria-label={`Seat ${s.seat_number}${s.seat_type !== 'STANDARD' ? `, ${s.seat_type.toLowerCase()}` : ''}, ${disabled ? 'not available' : isSelected ? 'selected' : 'available'}`}
        onClick={() => onToggle(s)}
      >
        <span className="seat-back" />
        <span className="seat-num">{s.seat_number.replace(/^S/, '')}</span>
        {s.seat_type === 'ACCESSIBLE' && <Accessibility size={10} className="seat-icon" />}
      </button>
    );
  };

  let n = 0;
  return (
    <div className={`bus-plan ${wide ? 'wide' : ''}`}>
      <div className="bus-front">
        <span className="driver"><UserRound size={ICON.md} /> Driver</span>
        <span className="door"><DoorOpen size={ICON.sm} /> Door</span>
      </div>
      <div className="bus-rows">
        {rows.map((row, r) => {
          const bench = row.length > perRow;
          return (
            <div key={r} className="bus-row">
              <div className="seat-group">{row.slice(0, left).map((s) => seatButton(s, n++))}</div>
              <div className="aisle">{bench ? seatButton(row[left]!, n++) : null}</div>
              <div className="seat-group">{row.slice(bench ? left + 1 : left).map((s) => seatButton(s, n++))}</div>
            </div>
          );
        })}
      </div>
      <div className="bus-rear">Rear</div>
    </div>
  );
}
