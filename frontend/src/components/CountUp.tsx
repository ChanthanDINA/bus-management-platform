import { useEffect, useRef, useState } from 'react';

const reducedMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
const defaultFormat = (n: number) => Math.round(n).toLocaleString('en-US');

interface Props {
  value: number;
  duration?: number;
  /** Decimal places kept while animating (e.g. 1 for percentages). */
  decimals?: number;
  format?: (n: number) => string;
}

/** Animates a number from its previous value to the new one (ease-out). */
export function CountUp({ value, duration = 700, decimals = 0, format = defaultFormat }: Props) {
  const [display, setDisplay] = useState(value);
  const from = useRef(0);

  useEffect(() => {
    if (reducedMotion()) { setDisplay(value); from.current = value; return; }
    const start = performance.now();
    const origin = from.current;
    const factor = 10 ** decimals;
    let frame = 0;
    const tick = (now: number) => {
      const t = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - t, 3);
      setDisplay(Math.round((origin + (value - origin) * eased) * factor) / factor);
      if (t < 1) frame = requestAnimationFrame(tick);
      else from.current = value;
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [value, duration, decimals]);

  return <>{format(display)}</>;
}
