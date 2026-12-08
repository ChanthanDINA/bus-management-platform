import type { LucideIcon } from 'lucide-react';
import type { CSSProperties, ReactNode } from 'react';
import { ICON } from '../lib/ui';
import { CountUp } from './CountUp';
import { Skeleton } from './Skeleton';

interface Props {
  label: string;
  value: number;
  icon: LucideIcon;
  hint?: ReactNode;
  loading?: boolean;
  index?: number;
  onClick?: () => void;
  format?: (n: number) => string;
  decimals?: number;
}

export function MetricCard({ label, value, icon: Icon, hint, loading, index = 0, onClick, format, decimals }: Props) {
  return (
    <button
      type="button"
      className="card metric stagger"
      style={{ '--i': index } as CSSProperties}
      onClick={onClick}
      disabled={!onClick}
    >
      <div className="metric-top">
        <span className="metric-label">{label}</span>
        <span className="icon-tile"><Icon size={ICON.md} /></span>
      </div>
      <strong className="metric-value">{loading ? <Skeleton width={64} height={26} /> : <CountUp value={value} format={format} decimals={decimals} />}</strong>
      <span className="metric-hint">{loading ? <Skeleton width={120} height={10} /> : hint}</span>
    </button>
  );
}
