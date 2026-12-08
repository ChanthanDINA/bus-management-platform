import { useEffect, useRef, useState } from 'react';

interface Props { tabs: { id: string; label: string }[]; active: string; onChange: (id: string) => void }

/** Underlined tab bar with a sliding indicator; scrolls horizontally on narrow screens. */
export function Tabs({ tabs, active, onChange }: Props) {
  const bar = useRef<HTMLDivElement>(null);
  const [indicator, setIndicator] = useState({ left: 0, width: 0 });

  useEffect(() => {
    const el = bar.current?.querySelector<HTMLButtonElement>(`[data-tab="${active}"]`);
    if (!el) return;
    setIndicator({ left: el.offsetLeft, width: el.offsetWidth });
    el.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
  }, [active, tabs]);

  return (
    <div className="tabs" role="tablist" ref={bar}>
      {tabs.map((t) => (
        <button
          key={t.id}
          type="button"
          role="tab"
          data-tab={t.id}
          aria-selected={t.id === active}
          className={`tab ${t.id === active ? 'active' : ''}`}
          onClick={() => onChange(t.id)}
        >
          {t.label}
        </button>
      ))}
      <span className="tab-indicator" style={{ transform: `translateX(${indicator.left}px)`, width: indicator.width }} />
    </div>
  );
}
