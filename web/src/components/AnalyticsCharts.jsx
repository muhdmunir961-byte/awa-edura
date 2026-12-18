import React, { useMemo, useRef, useState } from "react";

/* ---------------------------------------------------------------------------
   Chart primitives. Rules of the house:
   - geometry is computed from the data (no minimum floors, no invented defaults)
   - percentages use largest-remainder rounding so they always sum to 100
   - every chart has a keyboard-reachable readout and a table alternative
   - an empty series renders an explicit empty state, never a plausible number
   --------------------------------------------------------------------------- */

export const CHART_COLORS = [
  "var(--chart-1)",
  "var(--chart-2)",
  "var(--chart-3)",
  "var(--chart-4)",
  "var(--chart-5)",
  "var(--chart-6)",
];

export function ChartEmpty({ label = "Belum ada data untuk ditampilkan", height = 140 }) {
  return (
    <div
      className="grid place-items-center text-center px-4"
      style={{ minHeight: height }}
      role="status"
    >
      <div className="space-y-1.5">
        <div className="mx-auto w-9 h-9 rounded-full inset grid place-items-center" aria-hidden="true">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" className="opacity-60">
            <path d="M4 19V5M4 19h16" />
            <path d="M8 15v-3M12 15V8" className="opacity-50" />
          </svg>
        </div>
        <p className="t-200 text-[var(--text-muted)] max-w-[220px]">{label}</p>
      </div>
    </div>
  );
}

/* --- number helpers ------------------------------------------------------- */

export function niceStep(range, tickCount = 4) {
  const raw = (range || 1) / Math.max(1, tickCount);
  const mag = Math.pow(10, Math.floor(Math.log10(raw || 1)));
  const norm = raw / mag;
  const mult = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 5 ? 5 : 10;
  return mult * mag;
}

export function niceScale(maxValue, { ticks = 4, minValue = 0 } = {}) {
  const hi = Number.isFinite(maxValue) ? maxValue : 0;
  const lo = Number.isFinite(minValue) ? minValue : 0;
  if (hi <= lo) return { min: lo, max: lo + 1, step: 1, values: [lo, lo + 1] };
  const step = niceStep(hi - lo, ticks);
  const max = Math.ceil(hi / step) * step;
  const min = Math.floor(lo / step) * step;
  const values = [];
  for (let v = min; v <= max + step * 0.001; v += step) values.push(Math.round(v * 1e6) / 1e6);
  return { min, max, step, values };
}

/** Percentages that always add up to exactly 100 (largest remainder method). */
export function exactPercents(values) {
  const total = values.reduce((a, b) => a + b, 0);
  if (!total) return values.map(() => 0);
  const raw = values.map((v) => (v / total) * 100);
  const floors = raw.map(Math.floor);
  let left = 100 - floors.reduce((a, b) => a + b, 0);
  const order = raw
    .map((v, i) => ({ i, frac: v - Math.floor(v) }))
    .filter((o) => values[o.i] > 0)
    .sort((a, b) => b.frac - a.frac);
  let k = 0;
  while (left > 0 && order.length) {
    floors[order[k % order.length].i] += 1;
    left -= 1;
    k += 1;
  }
  return floors;
}

/* --- Donut ---------------------------------------------------------------- */

function polar(cx, cy, r, angleDeg) {
  const a = ((angleDeg - 90) * Math.PI) / 180;
  return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
}

function arcPath(cx, cy, rOuter, rInner, start, end) {
  if (end - start <= 0.0001) return "";
  const [x1, y1] = polar(cx, cy, rOuter, start);
  const [x2, y2] = polar(cx, cy, rOuter, end);
  const [x3, y3] = polar(cx, cy, rInner, end);
  const [x4, y4] = polar(cx, cy, rInner, start);
  const large = end - start > 180 ? 1 : 0;
  return [
    `M ${x1.toFixed(3)} ${y1.toFixed(3)}`,
    `A ${rOuter} ${rOuter} 0 ${large} 1 ${x2.toFixed(3)} ${y2.toFixed(3)}`,
    `L ${x3.toFixed(3)} ${y3.toFixed(3)}`,
    `A ${rInner} ${rInner} 0 ${large} 0 ${x4.toFixed(3)} ${y4.toFixed(3)}`,
    "Z",
  ].join(" ");
}

export function DonutChart({
  slices = [],
  centerLabel = "Total",
  centerValue = 0,
  size = 148,
  emptyLabel,
  ariaLabel = "Komposisi data",
}) {
  const [active, setActive] = useState(null);
  const clean = slices.map((s, i) => ({
    ...s,
    value: Math.max(0, Number(s.value) || 0),
    color: s.color || CHART_COLORS[i % CHART_COLORS.length],
  }));
  const total = clean.reduce((a, s) => a + s.value, 0);
  const percents = exactPercents(clean.map((s) => s.value));
  const nonZero = clean.filter((s) => s.value > 0).length;

  const geometry = useMemo(() => {
    if (!total) return null;
    const cx = 60;
    const cy = 60;
    const rOuter = 56;
    const rInner = 40;
    const gap = nonZero > 1 ? 1.6 : 0; // degrees of visual separation per edge
    let cursor = 0;
    return clean.map((s) => {
      const sweep = (s.value / total) * 360;
      const start = cursor;
      const end = cursor + sweep;
      cursor = end;
      if (s.value <= 0) return { ...s, path: "" };
      const inset = Math.min(gap / 2, sweep / 4);
      return { ...s, path: arcPath(cx, cy, rOuter, rInner, start + inset, end - inset) };
    });
  }, [clean, total, nonZero]);

  if (!total) {
    return <ChartEmpty label={emptyLabel || "Belum ada data kehadiran untuk ditampilkan"} height={size} />;
  }

  const shown = active !== null ? clean[active] : null;

  return (
    <div className="flex flex-col sm:flex-row items-center gap-5">
      <div className="relative shrink-0" style={{ width: size, height: size }}>
        <svg
          viewBox="0 0 120 120"
          className="w-full h-full"
          role="img"
          aria-label={`${ariaLabel}: ${clean.map((s) => `${s.label} ${s.value}`).join(", ")}`}
        >
          <circle cx="60" cy="60" r="48" fill="none" stroke="var(--grid-line)" strokeWidth="1" />
          {geometry.map((s, i) => (
            <path
              key={s.label}
              d={s.path}
              fill={s.color}
              opacity={active === null || active === i ? 1 : 0.38}
              style={{ transition: "opacity 150ms var(--ease-out)" }}
              onMouseEnter={() => setActive(i)}
              onMouseLeave={() => setActive(null)}
            />
          ))}
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center text-center pointer-events-none" style={{ padding: "0 24%" }}>
          <span className="t-100 font-bold text-[var(--text-muted)] leading-tight line-clamp-2 max-w-full">
            {shown ? shown.label : centerLabel}
          </span>
          <b className="num t-700 font-extrabold leading-none mt-0.5">
            {shown ? shown.value : centerValue}
          </b>
          {shown && (
            <span className="t-200 num text-[var(--text-muted)] mt-0.5">{percents[active]}%</span>
          )}
        </div>
      </div>

      <ul className="grid grid-cols-2 gap-2 flex-1 w-full">
        {clean.map((s, i) => (
          <li key={s.label}>
            <button
              type="button"
              onMouseEnter={() => setActive(i)}
              onMouseLeave={() => setActive(null)}
              onFocus={() => setActive(i)}
              onBlur={() => setActive(null)}
              aria-label={`${s.label}: ${s.value} (${percents[i]}%)`}
              className="w-full glass-tile p-2.5 text-left flex items-center gap-2.5 cursor-default"
              style={{ borderColor: active === i ? "var(--border-strong)" : undefined }}
            >
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ background: s.color }}
                aria-hidden="true"
              />
              <span className="min-w-0">
                <span className="t-200 text-[var(--text-muted)] block truncate">{s.label}</span>
                <span className="num t-300 font-extrabold block">
                  {s.value}
                  <span className="t-200 font-semibold text-[var(--text-muted)]"> · {percents[i]}%</span>
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>

      <table className="sr-only">
        <caption>{ariaLabel}</caption>
        <thead>
          <tr>
            <th>Kategori</th>
            <th>Jumlah</th>
            <th>Persen</th>
          </tr>
        </thead>
        <tbody>
          {clean.map((s, i) => (
            <tr key={s.label}>
              <td>{s.label}</td>
              <td>{s.value}</td>
              <td>{percents[i]}%</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* --- Bars ----------------------------------------------------------------- */

export function BarChart({
  items = [],
  max: fixedMax,
  unit = "%",
  height = 148,
  ariaLabel = "Perbandingan data",
  emptyLabel,
  tickCount = 4,
}) {
  const [active, setActive] = useState(null);
  const data = items.map((it, i) => ({
    ...it,
    value: it.value === null || it.value === undefined ? null : Number(it.value),
    color: it.color || CHART_COLORS[i % CHART_COLORS.length],
  }));
  const numeric = data.filter((d) => d.value !== null);
  if (!data.length || !numeric.length) {
    return <ChartEmpty label={emptyLabel || "Belum ada data untuk grafik ini"} height={height} />;
  }

  const dataMax = Math.max(...numeric.map((d) => d.value), 0);
  const scale = fixedMax ? { min: 0, max: fixedMax, values: buildTicks(fixedMax, tickCount) } : niceScale(dataMax, { ticks: tickCount });
  const span = Math.max(1, scale.max - scale.min);

  return (
    <div role="img" aria-label={`${ariaLabel}: ${data.filter((d) => d.value !== null).map((d) => `${d.label} ${d.value}${unit}`).join(", ")}`}>
      <div className="flex gap-2">
        {/* y axis ticks */}
        <div
          className="shrink-0 flex flex-col justify-between text-right"
          style={{ height, width: 30 }}
          aria-hidden="true"
        >
          {[...scale.values].reverse().map((v) => (
            <span key={v} className="t-100 num text-[var(--text-faint)] leading-none">
              {formatTick(v, scale.step)}
            </span>
          ))}
        </div>

        {/* plot */}
        <div className="flex-1 min-w-0">
          <div className="relative" style={{ height }}>
            {scale.values.map((v) => {
              const y = ((scale.max - v) / span) * 100;
              return (
                <div
                  key={v}
                  aria-hidden="true"
                  className="absolute left-0 right-0 border-t"
                  style={{ top: `${y}%`, borderColor: v === scale.min ? "var(--border-soft)" : "var(--grid-line)" }}
                />
              );
            })}
            <div className="absolute inset-0 grid items-end gap-2" style={{ gridTemplateColumns: `repeat(${data.length}, minmax(0, 1fr))` }}>
              {data.map((d, i) => {
                const pct = d.value === null ? 0 : ((d.value - scale.min) / span) * 100;
                return (
                  <button
                    key={d.label}
                    type="button"
                    tabIndex={0}
                    onMouseEnter={() => setActive(i)}
                    onMouseLeave={() => setActive(null)}
                    onFocus={() => setActive(i)}
                    onBlur={() => setActive(null)}
                    aria-label={`${d.label}: ${d.value === null ? "belum ada data" : `${d.value}${unit}`}${d.caption ? `, ${d.caption}` : ""}`}
                    className="relative h-full flex flex-col justify-end items-center cursor-default rounded-t-lg"
                    style={{ background: active === i ? "var(--surface-2)" : "transparent" }}
                  >
                    {d.value !== null && (
                      <span
                        className="t-100 num font-bold mb-1 tabular-nums"
                        style={{ color: active === i ? "var(--text-main)" : "var(--text-muted)" }}
                      >
                        {d.value}
                        {unit}
                      </span>
                    )}
                    {d.value === null ? (
                      <span className="t-100 text-[var(--text-faint)] mb-2">—</span>
                    ) : (
                      <span
                        className="w-full rounded-t-[10px] transition-[height] duration-300"
                        style={{
                          height: `calc(${Math.max(pct, pct === 0 ? 0 : 1.5)}% * ${(height - 22) / height})`,
                          minHeight: d.value > 0 ? 4 : 2,
                          background: d.color,
                          opacity: active === null || active === i ? 1 : 0.55,
                          transitionTimingFunction: "var(--ease-out)",
                        }}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* x labels */}
          <div className="grid gap-2 mt-2" style={{ gridTemplateColumns: `repeat(${data.length}, minmax(0, 1fr))` }}>
            {data.map((d) => (
              <span
                key={d.label}
                title={d.caption ? `${d.label} — ${d.caption}` : d.label}
                className="t-200 font-bold text-center truncate text-[var(--text-muted)]"
              >
                {d.label}
              </span>
            ))}
          </div>
        </div>
      </div>

      {active !== null && data[active] && (data[active].caption || data[active].detail) && (
        <p className="t-200 text-[var(--text-muted)] mt-2 text-center">
          <strong className="text-[var(--text-main)]">{data[active].label}</strong>
          {" · "}
          {data[active].value === null ? "belum ada data" : `${data[active].value}${unit}`}
          {data[active].detail ? ` · ${data[active].detail}` : ""}
        </p>
      )}
    </div>
  );
}

function buildTicks(max, count) {
  const step = max / count;
  const out = [];
  for (let v = 0; v <= max + step * 0.001; v += step) out.push(Math.round(v * 1e6) / 1e6);
  return out;
}

function formatTick(v, step) {
  if (step < 1) return v.toFixed(1);
  return Math.round(v).toString();
}

/* --- Trend ---------------------------------------------------------------- */

export function TrendChart({
  points = [],
  unit = "%",
  height = 132,
  ariaLabel = "Tren harian",
  emptyLabel = "Belum ada data harian untuk tren ini",
}) {
  const [active, setActive] = useState(null);
  const wrapRef = useRef(null);
  const data = points.map((p) => ({
    ...p,
    value: p.value === null || p.value === undefined || Number.isNaN(Number(p.value)) ? null : Number(p.value),
  }));
  const numeric = data.filter((d) => d.value !== null);

  if (numeric.length < 1) {
    return <ChartEmpty label={emptyLabel} height={height} />;
  }

  const rawMin = Math.min(...numeric.map((d) => d.value));
  const rawMax = Math.max(...numeric.map((d) => d.value));
  const pad = Math.max(1, (rawMax - rawMin) * 0.18);
  const lo = Math.max(0, rawMin - pad);
  const hi = Math.min(100, rawMax + pad);
  const step = niceStep(Math.max(1, hi - lo), 3);
  const min = Math.max(0, Math.floor(lo / step) * step);
  const max = Math.min(100, Math.ceil(hi / step) * step);
  const span = Math.max(1, max - min);

  const W = 340;
  const H = 140;
  const padL = 30;
  const padR = 8;
  const padT = 14;
  const padB = 24;
  const plotW = W - padL - padR;
  const plotH = H - padT - padB;

  const xOf = (i) => (data.length === 1 ? padL + plotW / 2 : padL + (i / (data.length - 1)) * plotW);
  const yOf = (v) => padT + (1 - (v - min) / span) * plotH;

  const ticks = [];
  for (let v = min; v <= max + step * 0.001; v += step) ticks.push(Math.round(v * 1e6) / 1e6);

  // Build a continuous path only over points that have values (gaps stay gaps)
  const segments = [];
  let current = [];
  data.forEach((d, i) => {
    if (d.value === null) {
      if (current.length) segments.push(current);
      current = [];
    } else {
      current.push(`${xOf(i).toFixed(2)},${yOf(d.value).toFixed(2)}`);
    }
  });
  if (current.length) segments.push(current);

  const linePath = segments
    .filter((s) => s.length > 1)
    .map((s) => `M${s.join(" L")}`)
    .join(" ");
  const firstNumericIdx = data.findIndex((d) => d.value !== null);
  const lastNumericIdx = data.length - 1 - [...data].reverse().findIndex((d) => d.value !== null);
  const areaPath =
    linePath && numeric.length > 1
      ? `${linePath} L${xOf(lastNumericIdx).toFixed(2)},${padT + plotH} L${xOf(firstNumericIdx).toFixed(2)},${padT + plotH} Z`
      : "";

  const activePoint = active !== null ? data[active] : null;

  return (
    <div className="relative" ref={wrapRef} role="img" aria-label={`${ariaLabel}: ${numeric.map((d) => `${d.label} ${d.value}${unit}`).join(", ")}`}>
      <div className="relative" style={{ height }}>
        <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" className="w-full h-full overflow-visible">
          <defs>
            <linearGradient id="eduraTrendFill" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="var(--ok)" stopOpacity="0.34" />
              <stop offset="100%" stopColor="var(--ok)" stopOpacity="0.02" />
            </linearGradient>
          </defs>

          {ticks.map((v) => (
            <g key={v}>
              <line
                x1={padL}
                x2={W - padR}
                y1={yOf(v)}
                y2={yOf(v)}
                stroke={v === min ? "var(--border-soft)" : "var(--grid-line)"}
                strokeWidth="1"
                vectorEffect="non-scaling-stroke"
              />
              <text
                x={padL - 6}
                y={yOf(v) + 3}
                textAnchor="end"
                style={{ fontSize: 8.5, fill: "var(--text-faint)", fontVariantNumeric: "tabular-nums" }}
              >
                {Math.round(v)}
              </text>
            </g>
          ))}

          {areaPath && <path d={areaPath} fill="url(#eduraTrendFill)" />}
          {linePath && (
            <path
              d={linePath}
              fill="none"
              stroke="var(--ok)"
              strokeWidth="2.2"
              strokeLinecap="round"
              strokeLinejoin="round"
              vectorEffect="non-scaling-stroke"
            />
          )}

          {data.map((d, i) =>
            d.value === null ? null : (
              <circle
                key={d.label}
                cx={xOf(i)}
                cy={yOf(d.value)}
                r={active === i ? 4.6 : 3}
                fill="var(--surface-1-solid)"
                stroke="var(--ok)"
                strokeWidth="2"
                vectorEffect="non-scaling-stroke"
                style={{ transition: "r 120ms var(--ease-out)" }}
              />
            )
          )}
        </svg>

        {/* Hover/focus targets sized to the data step */}
        <div className="absolute inset-0 flex" style={{ paddingLeft: `${(padL / W) * 100}%`, paddingRight: `${(padR / W) * 100}%` }}>
          {data.map((d, i) => (
            <button
              key={d.label}
              type="button"
              className="flex-1 h-full cursor-default"
              aria-label={`${d.label}: ${d.value === null ? "belum ada data" : `${d.value}${unit}`}`}
              onMouseEnter={() => setActive(i)}
              onMouseLeave={() => setActive(null)}
              onFocus={() => setActive(i)}
              onBlur={() => setActive(null)}
            />
          ))}
        </div>

        {activePoint && activePoint.value !== null && (
          <div
            className="pointer-events-none absolute z-10 px-2.5 py-1.5 rounded-xl text-center whitespace-nowrap"
            style={{
              left: `${(xOf(active) / W) * 100}%`,
              top: 0,
              transform: "translate(-50%, -100%)",
              background: "var(--surface-float)",
              border: "1px solid var(--border-strong)",
              boxShadow: "var(--shadow-2)",
            }}
          >
            <span className="t-100 num font-extrabold block">
              {activePoint.value}
              {unit}
            </span>
            <span className="t-100 text-[var(--text-muted)] block">{activePoint.fullLabel || activePoint.label}</span>
          </div>
        )}
      </div>

      <div className="flex justify-between mt-1.5" aria-hidden="true">
        {data.map((d, i) => (
          <span
            key={d.label}
            className={`t-200 num font-semibold text-center flex-1 truncate ${
              active === i ? "text-[var(--text-main)]" : "text-[var(--text-muted)]"
            }`}
          >
            {d.value === null ? "—" : `${d.value}${unit}`}
            <span className="block t-100 font-medium text-[var(--text-faint)]">{d.label}</span>
          </span>
        ))}
      </div>

      <table className="sr-only">
        <caption>{ariaLabel}</caption>
        <thead>
          <tr>
            <th>Hari</th>
            <th>Nilai</th>
          </tr>
        </thead>
        <tbody>
          {data.map((d) => (
            <tr key={d.label}>
              <td>{d.fullLabel || d.label}</td>
              <td>{d.value === null ? "belum ada data" : `${d.value}${unit}`}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* --- Compact stat spark line (no axes, for tiles) -------------------------- */

export function Sparkline({ values = [], height = 34, color = "var(--accent)" }) {
  const nums = values.filter((v) => typeof v === "number" && Number.isFinite(v));
  if (nums.length < 2) return null;
  const min = Math.min(...nums);
  const max = Math.max(...nums);
  const span = Math.max(1, max - min);
  const W = 100;
  const H = 30;
  const pts = nums.map((v, i) => {
    const x = (i / (nums.length - 1)) * W;
    const y = H - 2 - ((v - min) / span) * (H - 4);
    return `${x.toFixed(2)},${y.toFixed(2)}`;
  });
  return (
    <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" style={{ height }} className="w-full" aria-hidden="true">
      <path d={`M${pts.join(" L")}`} fill="none" stroke={color} strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

/* --- Backwards-compatible aliases (old imports keep working) --------------- */

export function AttendancePieChart({ slices, centerLabel, centerValue }) {
  return <DonutChart slices={slices} centerLabel={centerLabel} centerValue={centerValue} />;
}
export function PastelPillBarChart({ items, max = 100, unit = "%" }) {
  return <BarChart items={items} max={max} unit={unit} />;
}
export function TrendAreaChart({ points, unit = "%" }) {
  return <TrendChart points={points} unit={unit} />;
}
