import { ChevronRight, RefreshCw } from 'lucide-react';
import { useEffect, useState } from 'react';
import { fmt } from '../lib/format';
import { ICON } from '../lib/ui';

interface Props {
  section: string;
  title: string;
  subtitle?: string;
  healthy: boolean | null;
  updatedAt: Date | null;
  refreshing: boolean;
  onRefresh: () => void;
}

export function Topbar({ section, title, subtitle, healthy, updatedAt, refreshing, onRefresh }: Props) {
  const [, tick] = useState(0);
  useEffect(() => {
    const id = window.setInterval(() => tick((n) => n + 1), 15_000);
    return () => window.clearInterval(id);
  }, []);

  const health = healthy === null
    ? { tone: 'neutral', text: 'Checking API…' }
    : healthy ? { tone: 'success', text: 'All systems operational' } : { tone: 'danger', text: 'API unavailable' };

  return (
    <header className="topbar">
      <div>
        <nav className="breadcrumb" aria-label="Breadcrumb">
          <span>{section}</span>
          <ChevronRight size={ICON.xs} />
          <span aria-current="page">{title}</span>
        </nav>
        <h1 className="page-title">{title}</h1>
        {subtitle && <p className="page-subtitle">{subtitle}</p>}
      </div>
      <div className="topbar-actions">
        <span className={`health health-${health.tone}`} role="status">
          <span className="pulse" aria-hidden />
          {health.text}
        </span>
        <span className="updated">{updatedAt ? `Updated ${fmt.relative(updatedAt)}` : 'Not yet synced'}</span>
        <button type="button" className="btn btn-secondary" onClick={onRefresh} disabled={refreshing}>
          <RefreshCw size={ICON.sm} className={refreshing ? 'spin' : undefined} />
          {refreshing ? 'Syncing…' : 'Refresh'}
        </button>
      </div>
    </header>
  );
}
