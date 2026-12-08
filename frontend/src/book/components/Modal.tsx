import { X } from 'lucide-react';
import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ICON } from '../../lib/ui';

interface Props { open: boolean; title: string; onClose: () => void; children: ReactNode; width?: number }

export function Modal({ open, title, onClose, children, width = 440 }: Props) {
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const previous = document.activeElement as HTMLElement | null;
    panel.current?.querySelector<HTMLElement>('input, button')?.focus();
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { window.removeEventListener('keydown', onKey); document.body.style.overflow = ''; previous?.focus?.(); };
  }, [open, onClose]);
  if (!open) return null;
  return createPortal(
    <div className="bk-modal-root">
      <div className="bk-modal-backdrop" onClick={onClose} />
      <div className="bk-modal" role="dialog" aria-modal="true" aria-label={title} ref={panel} style={{ maxWidth: width }}>
        <header className="bk-modal-head">
          <h2>{title}</h2>
          <button type="button" className="icon-btn ghost" aria-label="Close" onClick={onClose}><X size={ICON.md} /></button>
        </header>
        {children}
      </div>
    </div>,
    document.body,
  );
}
