// Scales and round ticks, after the Weekly Markets terminal's chart/ticks.ts.
export type Scale = ((x: number) => number) & { domain: [number, number]; invert(px: number): number };
export function linear([a, b]: [number, number], [p, q]: [number, number]): Scale {
  const k = (q - p) / (b - a || 1);
  return Object.assign((x: number) => p + (x - a) * k, { domain: [a, b] as [number, number], invert: (px: number) => a + (px - p) / k });
}
export function niceStep(span: number, count = 5): number {
  const raw = (span || 1) / Math.max(1, count), p = 10 ** Math.floor(Math.log10(raw)), f = raw / p;
  return (f <= 1 ? 1 : f <= 2 ? 2 : f <= 2.5 ? 2.5 : f <= 5 ? 5 : 10) * p;
}
export function ticks([a, b]: [number, number], count = 5): number[] {
  const step = niceStep(b - a, count), out: number[] = [];
  for (let i = Math.ceil(a / step - 1e-9); i * step <= b + step * 1e-9; i++) out.push(+(i * step).toPrecision(12));
  return out;
}
/** A domain round the values, with room at each end. */
export function around(values: readonly number[], pad = 0.06): [number, number] {
  const lo = Math.min(...values), hi = Math.max(...values), room = (hi - lo || 1) * pad;
  return [lo - room, hi + room];
}
/** A number with a true minus sign, and a plus sign when it is a change. */
export const fmt = (x: number, digits = 2, signed = false): string => {
  const s = Math.abs(x).toFixed(digits), zero = Number(s) === 0;
  return `${zero ? "" : x < 0 ? "−" : signed ? "+" : ""}${s}`;
};
export const percent = (p: number, digits = 1): string => `${(100 * p).toFixed(digits)}%`;
