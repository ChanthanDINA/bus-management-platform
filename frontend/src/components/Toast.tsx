import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { createContext, useCallback, useContext, useMemo, useRef, useState, type ReactNode } from 'react';
import { ICON } from '../lib/ui';

type Kind = 'success' | 'error' | 'info';
interface ToastItem { id: number; kind: Kind; title: string; message?: string; leaving?: boolean }
type Notify = (kind: Kind, title: string, message?: string) => void;

const ToastContext = createContext<Notify>(() => {});
export const useToast = () => useContext(ToastContext);

const ICONS = { success: CheckCircle2, error: AlertTriangle, info: Info };
const LIFETIME_MS = 4500;
const EXIT_MS = 200;

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const nextId = useRef(1);

  const dismiss = useCallback((id: number) => {
    setItems((all) => all.map((t) => (t.id === id ? { ...t, leaving: true } : t)));
    window.setTimeout(() => setItems((all) => all.filter((t) => t.id !== id)), EXIT_MS);
  }, []);

  const notify = useCallback<Notify>((kind, title, message) => {
    const id = nextId.current++;
    setItems((all) => [...all.slice(-3), { id, kind, title, message }]);
    window.setTimeout(() => dismiss(id), LIFETIME_MS);
  }, [dismiss]);

  const value = useMemo(() => notify, [notify]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div className="toast-region" role="status" aria-live="polite">
        {items.map((t) => {
          const Icon = ICONS[t.kind];
          return (
            <div key={t.id} className={`toast toast-${t.kind} ${t.leaving ? 'leaving' : ''}`}>
              <Icon size={ICON.md} className="toast-icon" />
              <div className="toast-body">
                <strong>{t.title}</strong>
                {t.message && <span>{t.message}</span>}
              </div>
              <button type="button" className="icon-btn ghost" aria-label="Dismiss" onClick={() => dismiss(t.id)}>
                <X size={ICON.xs} />
              </button>
            </div>
          );
        })}
      </div>
    </ToastContext.Provider>
  );
}
