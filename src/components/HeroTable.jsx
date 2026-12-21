// Top-down dinner table for the homepage hero: three places already set,
// one chair pulled out with an empty plate — the seat that is waiting for you.
// Purely decorative (aria-hidden); the settle-in animation lives in index.css.

const SETTINGS = [
  { cx: 150, cy: 165, row: 'top', food: '#e2b26a' },
  { cx: 290, cy: 165, row: 'top', food: '#9daf7c' },
  { cx: 150, cy: 275, row: 'bottom', food: '#cf7448' },
]

function Cutlery({ cx, cy }) {
  return (
    <g className="ht-cutlery">
      {/* fork */}
      <rect x={cx - 48} y={cy - 20} width="3" height="40" rx="1.5" />
      <rect x={cx - 51} y={cy - 22} width="9" height="9" rx="2" />
      {/* knife */}
      <rect x={cx + 45} y={cy - 22} width="4" height="44" rx="2" />
    </g>
  )
}

function Chair({ cx, row, pulledOut = false }) {
  const y = row === 'top' ? 76 : pulledOut ? 352 : 338
  return (
    <rect
      className={`ht-chair${pulledOut ? ' ht-chair-out' : ''}`}
      x={cx - 40}
      y={y}
      width="80"
      height="28"
      rx="11"
      transform={pulledOut ? `rotate(-7 ${cx} ${y + 14})` : undefined}
    />
  )
}

export default function HeroTable({ seatLabel }) {
  return (
    <svg
      className="hero-table-svg"
      viewBox="36 56 368 344"
      role="presentation"
      aria-hidden="true"
      focusable="false"
    >
      <defs>
        <linearGradient id="ht-wood" x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#f0e3cf" />
          <stop offset="1" stopColor="#e3cfb1" />
        </linearGradient>
        <radialGradient id="ht-glow">
          <stop offset="0" stopColor="#f6b25c" stopOpacity="0.55" />
          <stop offset="0.45" stopColor="#f6b25c" stopOpacity="0.18" />
          <stop offset="1" stopColor="#f6b25c" stopOpacity="0" />
        </radialGradient>
        <filter id="ht-shadow" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="10" stdDeviation="12" floodColor="#6b4a2b" floodOpacity="0.14" />
        </filter>
      </defs>

      {/* chairs sit behind the table */}
      <g className="ht-chairs">
        {SETTINGS.map((s) => (
          <Chair key={`c-${s.cx}-${s.row}`} cx={s.cx} row={s.row} />
        ))}
        <Chair cx={290} row="bottom" pulledOut />
      </g>

      <rect className="ht-table" x="60" y="108" width="320" height="224" rx="22" fill="url(#ht-wood)" filter="url(#ht-shadow)" />
      <rect className="ht-runner" x="60" y="204" width="320" height="32" />

      {SETTINGS.map((s, i) => (
        <g key={`s-${s.cx}-${s.cy}`} className="ht-setting" style={{ '--i': i }}>
          <Cutlery cx={s.cx} cy={s.cy} />
          <circle className="ht-glass" cx={s.cx + 40} cy={s.row === 'top' ? s.cy - 37 : s.cy + 37} r="7.5" />
          <circle className="ht-plate" cx={s.cx} cy={s.cy} r="34" />
          <circle className="ht-plate-rim" cx={s.cx} cy={s.cy} r="25" />
          <circle cx={s.cx} cy={s.cy} r="17" fill={s.food} opacity="0.85" />
        </g>
      ))}

      {/* the empty seat */}
      <g className="ht-seat">
        <circle className="ht-seat-plate" cx="290" cy="275" r="34" pathLength="100" />
        <text className="ht-seat-label" x="290" y="279" textAnchor="middle">{seatLabel}</text>
      </g>

      {/* candle on the runner */}
      <g className="ht-candle">
        <circle className="ht-candle-glow" cx="220" cy="220" r="52" fill="url(#ht-glow)" />
        <circle cx="220" cy="220" r="8" fill="#fbf4e8" stroke="#dcc8a6" strokeWidth="1" />
        <circle cx="220" cy="220" r="3.5" fill="#f0a443" />
      </g>
    </svg>
  )
}
