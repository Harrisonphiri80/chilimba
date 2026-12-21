/** Circle of members in payout order: green = paid out, orange = current, outline = upcoming. */
export default function RotationRing({ cycles, label }) {
  const n = cycles.length;
  if (n === 0) return null;
  const currentIndex = cycles.findIndex((c) => c.payout_status === 'pending');
  const r = 100, cx = 130, cy = 130;
  return (
    <svg viewBox="0 0 260 260" width="260" height="260" role="img" aria-label={label}>
      <circle cx={cx} cy={cy} r={r} fill="none" stroke="#e4e4df" strokeWidth="3" />
      {cycles.map((c, i) => {
        const angle = -Math.PI / 2 + (2 * Math.PI * i) / n;
        const x = cx + r * Math.cos(angle), y = cy + r * Math.sin(angle);
        const done = c.payout_status === 'paid', current = i === currentIndex;
        const fill = done ? '#14532d' : current ? '#d9731a' : '#ffffff';
        const stroke = current ? '#d9731a' : '#14532d';
        return (
          <g key={c.id}>
            <circle cx={x} cy={y} r="20" fill={fill} stroke={stroke} strokeWidth="2" />
            <text x={x} y={y + 5} textAnchor="middle" fontSize="15" fontWeight="700" fill={done || current ? '#fff' : '#14532d'}>
              {(c.recipient_name || '?').trim().charAt(0).toUpperCase()}
            </text>
          </g>
        );
      })}
      <text x={cx} y={cy + 8} textAnchor="middle" fontSize="26" fontWeight="700" fill="#1a1a1a">
        {currentIndex === -1 ? n : currentIndex + 1} / {n}
      </text>
    </svg>
  );
}
