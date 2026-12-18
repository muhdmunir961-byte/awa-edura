import React, { useState } from "react";

// Donut / Pie Chart computed from real attendance slices
export function AttendancePieChart({ slices = [], centerLabel = "Total", centerValue = 0 }) {
  const [hovered, setHovered] = useState(null);
  const total = Math.max(1, slices.reduce((acc, s) => acc + s.value, 0));
  const r = 46;
  const c = 2 * Math.PI * r;
  let offset = 0;

  return (
    <div className="flex flex-col sm:flex-row items-center gap-5">
      <div className="relative w-36 h-36 shrink-0">
        <svg viewBox="0 0 120 120" className="w-full h-full -rotate-90">
          <circle cx="60" cy="60" r={r} fill="none" stroke="rgba(148,163,184,0.14)" strokeWidth="14" />
          {slices.map((s, idx) => {
            const len = (s.value / total) * c;
            const dashOffset = -offset;
            offset += len;
            const isHover = hovered === idx;
            return (
              <circle
                key={s.label}
                cx="60"
                cy="60"
                r={r}
                fill="none"
                stroke={s.color}
                strokeWidth={isHover ? 17 : 14}
                strokeDasharray={`${Math.max(0, len - 2)} ${c}`}
                strokeDashoffset={dashOffset}
                strokeLinecap="round"
                onMouseEnter={() => setHovered(idx)}
                onMouseLeave={() => setHovered(null)}
                className="transition-all duration-200 cursor-pointer"
              />
            );
          })}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--text-muted)]">
            {hovered !== null ? slices[hovered]?.label : centerLabel}
          </span>
          <b className="text-[22px] font-extrabold tracking-tight leading-none mt-0.5">
            {hovered !== null ? slices[hovered]?.value : centerValue}
          </b>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 flex-1 w-full">
        {slices.map((s, idx) => {
          const pct = Math.round((s.value / total) * 100);
          return (
            <button
              key={s.label}
              type="button"
              onMouseEnter={() => setHovered(idx)}
              onMouseLeave={() => setHovered(null)}
              className="glass-tile p-2.5 text-left flex items-center gap-2.5"
            >
              <span className="w-2.5 h-2.5 rounded-full shrink-0" style={{ background: s.color }} />
              <div className="min-w-0">
                <div className="text-[11px] text-[var(--text-muted)] truncate">{s.label}</div>
                <div className="text-[13px] font-extrabold tabular-nums">
                  {s.value} <span className="text-[10.5px] font-semibold opacity-70">({pct}%)</span>
                </div>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}

// Pastel Pill Bar Chart inspired directly by the dark glassmorphism reference screenshot
const PASTEL_COLS = ["#FBCFE8", "#D9F99D", "#FDE68A", "#BFDBFE", "#DDD6FE", "#A7F3D0"];

export function PastelPillBarChart({ items = [] }) {
  return (
    <div className="grid grid-cols-6 gap-2.5 items-end pt-2">
      {items.map((item, i) => {
        const color = PASTEL_COLS[i % PASTEL_COLS.length];
        const height = Math.max(16, Math.min(100, item.pct));
        return (
          <div key={item.label} className="flex flex-col items-center gap-1.5">
            <span className="text-[10.5px] font-bold text-[var(--text-muted)] tabular-nums">
              {item.pct}%
            </span>
            <div className="w-full h-28 rounded-2xl glass-tile p-1 flex items-end overflow-hidden">
              <div
                className="w-full rounded-xl transition-all duration-300"
                style={{ height: `${height}%`, background: color }}
                title={`${item.label}: ${item.pct}%`}
              />
            </div>
            <span className="text-[11px] font-bold truncate max-w-full">{item.label}</span>
          </div>
        );
      })}
    </div>
  );
}

// Smooth Area Trend Chart
export function TrendAreaChart({ points = [] }) {
  const max = Math.max(100, ...points.map((p) => p.value));
  const min = Math.min(70, ...points.map((p) => p.value));
  const span = Math.max(1, max - min);
  const w = 320;
  const h = 92;

  const coords = points.map((p, i) => {
    const x = points.length === 1 ? w / 2 : (i / (points.length - 1)) * w;
    const y = h - 10 - ((p.value - min) / span) * (h - 24);
    return { x, y, ...p };
  });

  const line = coords.map((pt, i) => `${i === 0 ? "M" : "L"}${pt.x.toFixed(1)},${pt.y.toFixed(1)}`).join(" ");
  const area = `${line} L${w},${h} L0,${h} Z`;

  return (
    <div className="space-y-2">
      <svg viewBox={`0 0 ${w} ${h}`} className="w-full h-24 overflow-visible">
        <defs>
          <linearGradient id="eduraTrendGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#86EFAC" stopOpacity="0.42" />
            <stop offset="100%" stopColor="#86EFAC" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        <path d={area} fill="url(#eduraTrendGrad)" />
        <path d={line} fill="none" stroke="#86EFAC" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
        {coords.map((pt) => (
          <g key={pt.label}>
            <circle cx={pt.x} cy={pt.y} r="3.6" fill="#0B0D11" stroke="#86EFAC" strokeWidth="2" />
          </g>
        ))}
      </svg>
      <div className="flex justify-between text-[10.5px] font-semibold text-[var(--text-muted)] px-1">
        {coords.map((pt) => (
          <span key={pt.label}>
            {pt.label} · {pt.value}%
          </span>
        ))}
      </div>
    </div>
  );
}
