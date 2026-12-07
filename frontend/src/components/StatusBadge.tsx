import { fmt, statusTone } from '../lib/format';

export function StatusBadge({ status }: { status: string | null | undefined }) {
  return (
    <span className={`badge badge-${statusTone(status)}`}>
      <span className="badge-dot" aria-hidden />
      {fmt.label(status)}
    </span>
  );
}
