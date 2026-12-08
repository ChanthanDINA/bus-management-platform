import { useId } from 'react';

/**
 * Animated night-drive scene for the login page. Purely decorative (aria-hidden).
 * The bus stays in place while scenery layers scroll at different speeds (parallax),
 * which reads as driving. All motion is CSS, so prefers-reduced-motion stops it.
 */

const STARS = Array.from({ length: 22 }, (_, i) => ({
  left: `${(i * 37 + 11) % 100}%`,
  top: `${(i * 23 + 7) % 55}%`,
  size: i % 4 === 0 ? 3 : 2,
  delay: `${(i % 7) * 0.6}s`,
}));

function Palm({ x, h, flip = false }: { x: number; h: number; flip?: boolean }) {
  const top = 140 - h;
  const lean = flip ? -10 : 10;
  return (
    <g>
      <path d={`M${x} 140 Q${x + lean / 2} ${top + h / 2} ${x + lean} ${top}`} stroke="currentColor" strokeWidth="4" fill="none" strokeLinecap="round" />
      {[-60, -25, 15, 50, 85].map((a) => (
        <path
          key={a}
          d={`M${x + lean} ${top} q${Math.cos((a * Math.PI) / 180) * 16} ${-8 + Math.abs(a) / 8} ${Math.cos((a * Math.PI) / 180) * 30} ${12 + Math.abs(a) / 6}`}
          stroke="currentColor" strokeWidth="3.5" fill="none" strokeLinecap="round"
        />
      ))}
    </g>
  );
}

function Building({ x, w, h }: { x: number; w: number; h: number }) {
  const windows = [];
  for (let wy = 140 - h + 8; wy < 130; wy += 12) {
    for (let wx = x + 6; wx < x + w - 8; wx += 11) {
      if ((wx * 7 + wy * 3) % 5 < 2) windows.push(<rect key={`${wx}-${wy}`} x={wx} y={wy} width="5" height="6" rx="1" className="lit-window" />);
    }
  }
  return <g><rect x={x} y={140 - h} width={w} height={h} rx="2" fill="currentColor" />{windows}</g>;
}

/** One 600px-wide tile; each layer renders it twice and scrolls by -50% for a seamless loop. */
function SceneryTile() {
  return (
    <svg viewBox="0 0 600 140" preserveAspectRatio="none" className="tile">
      <Building x={20} w={46} h={70} />
      <Palm x={110} h={88} />
      <Palm x={136} h={70} flip />
      <Building x={190} w={34} h={48} />
      <Building x={228} w={52} h={92} />
      <Palm x={330} h={96} />
      <Building x={390} w={40} h={58} />
      <Palm x={470} h={78} flip />
      <Building x={520} w={58} h={76} />
    </svg>
  );
}

function HillsTile() {
  return (
    <svg viewBox="0 0 600 140" preserveAspectRatio="none" className="tile">
      <path d="M0 140 L0 90 Q75 40 150 80 T300 70 T450 60 T600 90 L600 140 Z" fill="currentColor" />
    </svg>
  );
}

function Bus() {
  // Unique gradient ids per instance: a hidden duplicate scene would otherwise own the ids and the fills vanish.
  const uid = useId().replace(/:/g, '');
  const id = (name: string) => `${name}-${uid}`;
  return (
    <svg viewBox="0 0 260 112" className="bus-svg" overflow="visible">
      <defs>
        <linearGradient id={id('busBody')} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#f6b25e" />
          <stop offset="1" stopColor="#e08a2c" />
        </linearGradient>
        <linearGradient id={id('beam')} x1="0" y1="0" x2="1" y2="0">
          <stop offset="0" stopColor="#fff3cf" stopOpacity=".55" />
          <stop offset="1" stopColor="#fff3cf" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={id('glass')} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#2c4670" />
          <stop offset="1" stopColor="#16253d" />
        </linearGradient>
      </defs>

      {/* headlight beam */}
      <polygon className="beam" points="250,70 360,52 360,96" fill={`url(#${id('beam')})`} />

      {/* body */}
      <rect x="6" y="10" width="244" height="80" rx="14" fill={`url(#${id('busBody')})`} />
      <rect x="6" y="10" width="244" height="8" rx="4" fill="#fbc77f" opacity=".6" />

      {/* passenger windows with lit interior */}
      <rect x="18" y="24" width="160" height="30" rx="5" fill={`url(#${id('glass')})`} />
      {[56, 96, 136].map((x) => <rect key={x} x={x} y="24" width="4" height="30" fill="#e89a40" />)}
      {[24, 62, 102, 142].map((x, i) => (
        <rect key={x} x={x} y="28" width="30" height="8" rx="2" className="cabin-light" style={{ animationDelay: `${i * 0.4}s` }} />
      ))}

      {/* door */}
      <rect x="186" y="24" width="22" height="60" rx="3" fill={`url(#${id('glass')})`} stroke="#c97a22" strokeWidth="2" />
      <line x1="197" y1="24" x2="197" y2="84" stroke="#c97a22" strokeWidth="2" />

      {/* windshield */}
      <path d="M216 22 H238 Q248 22 248 34 V58 H216 Z" fill={`url(#${id('glass')})`} />
      <path d="M222 26 L232 26 L224 52 L218 52 Z" fill="#fff" opacity=".12" />

      {/* livery */}
      <rect x="6" y="60" width="174" height="7" fill="#0f1b2d" />
      <rect x="6" y="69" width="174" height="2.5" fill="#0f1b2d" opacity=".6" />
      <text x="84" y="84" fontSize="10" fontWeight="800" fill="#0f1b2d" letterSpacing="2" fontFamily="Inter, sans-serif">BMP EXPRESS</text>

      {/* lights + bumper */}
      <rect x="242" y="66" width="8" height="9" rx="2" fill="#fff6d6" className="headlight" />
      <rect x="6" y="66" width="5" height="9" rx="2" fill="#ff5a4a" />
      <rect x="6" y="86" width="244" height="6" rx="3" fill="#b86b1c" />

      {/* wheels */}
      {[58, 200].map((cx) => (
        <g key={cx}>
          <circle cx={cx} cy="92" r="19" fill="#0f1b2d" />
          <circle cx={cx} cy="92" r="15" fill="#0b1524" />
          <g className="wheel-spin">
            <circle cx={cx} cy="92" r="8" fill="#9fb0c8" />
            {[0, 60, 120].map((a) => (
              <rect key={a} x={cx - 1} y={85} width="2" height="14" fill="#55657e" transform={`rotate(${a} ${cx} 92)`} />
            ))}
            <circle cx={cx} cy="92" r="2.5" fill="#0b1524" />
          </g>
        </g>
      ))}
    </svg>
  );
}

export function BusScene({ compact = false }: { compact?: boolean }) {
  return (
    <div className={`bus-scene ${compact ? 'compact' : ''}`} aria-hidden>
      {!compact && (
        <div className="stars">
          {STARS.map((s, i) => (
            <span key={i} style={{ left: s.left, top: s.top, width: s.size, height: s.size, animationDelay: s.delay }} />
          ))}
        </div>
      )}
      <div className="moon" />
      <div className="layer hills"><HillsTile /><HillsTile /></div>
      <div className="layer scenery"><SceneryTile /><SceneryTile /></div>
      <div className="road">
        <div className="lane" />
      </div>
      <div className="bus">
        <div className="exhaust"><span /><span /><span /></div>
        <Bus />
      </div>
    </div>
  );
}
