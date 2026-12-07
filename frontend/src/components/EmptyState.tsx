import type { LucideIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { ICON } from '../lib/ui';

interface Props { icon: LucideIcon; title: string; description?: ReactNode; action?: ReactNode; compact?: boolean }

export function EmptyState({ icon: Icon, title, description, action, compact }: Props) {
  return (
    <div className={`empty ${compact ? 'empty-compact' : ''}`}>
      <div className="empty-icon"><Icon size={ICON.lg} /></div>
      <p className="empty-title">{title}</p>
      {description && <p className="empty-text">{description}</p>}
      {action}
    </div>
  );
}
