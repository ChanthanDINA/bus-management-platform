import { X } from 'lucide-react';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ICON } from '../lib/ui';

interface Props {
  open: boolean;
  title: string;
  subtitle?: ReactNode;
  onClose: () => void;
  children: ReactNode;
}

export const DRAWER_EXIT_MS = 220;

/**
 * Right-hand slide-over panel. Stays mounted while its exit animation plays;
 * the caller should keep passing the same content until DRAWER_EXIT_MS has passed.
 */
export function Drawer({ open, title, subtitle, onClose, children }: Props) {
  const [mounted, setMounted] = useState(open);
  const panel = useRef<HTMLElement>(null);

  useEffect(() => {
    if (open) { setMounted(true); return; }
    const t = window.setTimeout(() => setMounted(false), DRAWER_EXIT_MS);
    return () => window.clearTimeout(t);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    panel.current?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); previous?.focus?.(); };
  }, [open, onClose]);

  if (!mounted) return null;

  // Portal to <body>: animated ancestors (page transitions) would otherwise
  // become the containing block for position: fixed and clip the drawer.
  return createPortal(
    <div className={`drawer-root ${open ? 'open' : 'closing'}`}>
      <div className="drawer-backdrop" onClick={onClose} />
      <aside className="drawer" role="dialog" aria-modal="true" aria-label={title} ref={panel} tabIndex={-1}>
        <header className="drawer-head">
          <div>
            <h2>{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <button type="button" className="icon-btn" aria-label="Close details" onClick={onClose}>
            <X size={ICON.md} />
          </button>
        </header>
        <div className="drawer-body">{children}</div>
      </aside>
    </div>,
    document.body,
  );
}
