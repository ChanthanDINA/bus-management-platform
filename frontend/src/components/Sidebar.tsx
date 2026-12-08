import { Bus, ChevronsLeft, ChevronsRight, LogOut } from 'lucide-react';
import { NAV } from '../config/navigation';
import type { Kpis } from '../config/modules';
import { fmt } from '../lib/format';
import type { CurrentUser, ViewId } from '../lib/types';
import { ICON } from '../lib/ui';

interface Props {
  active: ViewId;
  onNavigate: (id: ViewId) => void;
  kpis: Kpis;
  user: CurrentUser | null;
  collapsed: boolean;
  onToggleCollapse: () => void;
  onSignOut: () => void;
}

export function Sidebar({ active, onNavigate, kpis, user, collapsed, onToggleCollapse, onSignOut }: Props) {
  const name = user?.full_name || user?.username || 'Signed in';
  const role = user?.roles[0] ? fmt.label(user.roles[0]) : 'Operator';

  return (
    <aside className={`sidebar ${collapsed ? 'collapsed' : ''}`} aria-label="Primary">
      <div className="brand">
        <span className="brand-mark"><Bus size={ICON.md} /></span>
        <div className="brand-text">
          <b>BMP</b>
          <small>Operations Console</small>
        </div>
      </div>

      <nav className="nav">
        {NAV.map((group) => (
          <div className="nav-group" key={group.label}>
            <span className="nav-label">{group.label}</span>
            {group.items.map(({ id, label, icon: Icon, badgeKpi }) => {
              const attention = badgeKpi ? Number(kpis[badgeKpi] ?? 0) : 0;
              return (
                <button
                  key={id}
                  type="button"
                  className={`nav-item ${active === id ? 'active' : ''}`}
                  aria-current={active === id ? 'page' : undefined}
                  title={collapsed ? label : undefined}
                  onClick={() => onNavigate(id)}
                >
                  <Icon size={ICON.md} />
                  <span className="nav-text">{label}</span>
                  {attention > 0 && (
                    <span className="nav-alert" title={`${attention} item(s) need attention`}>{attention}</span>
                  )}
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      <div className="sidebar-foot">
        <button type="button" className="nav-item collapse-btn" onClick={onToggleCollapse} title={collapsed ? 'Expand sidebar' : undefined}>
          {collapsed ? <ChevronsRight size={ICON.md} /> : <ChevronsLeft size={ICON.md} />}
          <span className="nav-text">Collapse</span>
        </button>
        <div className="user-card">
          <span className="avatar" aria-hidden>{fmt.initials(name)}</span>
          <div className="user-meta">
            <b title={name}>{name}</b>
            <small>{role}</small>
          </div>
          <button type="button" className="icon-btn dark" aria-label="Sign out" title="Sign out" onClick={onSignOut}>
            <LogOut size={ICON.sm} />
          </button>
        </div>
      </div>
    </aside>
  );
}
