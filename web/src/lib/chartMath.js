/* Pure helpers for the charts (no React, unit-tested). */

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
    floors[order[order.length ? k % order.length : 0].i] += 1;
    left -= 1;
    k += 1;
  }
  return floors;
}
