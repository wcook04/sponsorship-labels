// What the figures share: a row of squares, a count that opens its replies, a label as the list shows it.
import { useCallback, useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { openReplies } from "../place";
import { reducedMotion } from "../theme";
import type { One } from "./data";
import "./figures.css";

export type Tone = "paid" | "fact";

/** The width of an element, in pixels. 0 until it is known. */
export function useWidth(): [(el: HTMLElement | null) => void, number] {
  const [width, set] = useState(0), seen = useRef<ResizeObserver | undefined>(undefined);
  const ref = useCallback((el: HTMLElement | null) => {
    seen.current?.disconnect();
    if (!el) return;
    set(el.clientWidth);
    seen.current = new ResizeObserver(() => set(el.clientWidth));
    seen.current.observe(el);
  }, []);
  return [ref, width];
}
/** True from the moment that the element first comes into view. */
function useSeen(el: React.RefObject<Element | null>): boolean {
  const [seen, set] = useState(() => reducedMotion() || !("IntersectionObserver" in window));
  useEffect(() => {
    if (seen || !el.current) return;
    const io = new IntersectionObserver((all) => { if (all.some((e) => e.isIntersecting)) { set(true); io.disconnect(); } }, { threshold: 0.2 });
    io.observe(el.current);
    return () => io.disconnect();
  }, [seen, el]);
  return seen;
}

/**
 * The room that a figure has. The page's type grows with the window, so the steps are counted in its units: `small` in a note,
 * `phone`, `narrow`, `column`, and `wide` where the names and the counts fit beside the marks.
 */
export interface Room { width: number; /** The size of the page's type, in pixels. */ em: number; size: "small" | "phone" | "narrow" | "column" | "wide" }
/** A figure on the page's own ground. */
export function Drawing({ title, small, children, className = "" }: { title?: string; small?: boolean; className?: string; children: (room: Room) => ReactNode }) {
  const [ref, width] = useWidth(), root = parseFloat(getComputedStyle(document.documentElement).fontSize), w = width / root;
  const size: Room["size"] = small ? "small" : w >= 46 ? "wide" : w < 27.5 ? "phone" : w < 32.5 ? "narrow" : "column";
  return <div ref={ref} className={`fg ${className}`} data-size={size}>{title && <h3 className="fg-title">{title}</h3>}{width > 0 && children({ width, size, em: root })}</div>;
}
/** The height of a drawing at some widths, both in units of the page's type. */
export type Heights = [width: number, height: number][];
const between = (all: Heights, w: number): number => {
  const i = all.findIndex(([x]) => x >= w);
  if (i <= 0) return all.at(i)![1];
  const [[a, b], [c, d]] = [all[i - 1], all[i]];
  return b + ((d - b) * (w - a)) / (c - a);
};
/** Holds the place while the replies are on their way, at the height that the drawing will have. */
export function Waiting({ failed, height }: { failed: boolean; height: number | Heights }) {
  const [ref, width] = useWidth(), em = parseFloat(getComputedStyle(document.documentElement).fontSize);
  return <div ref={ref} className="fg" data-waiting={!failed || undefined} style={{ minHeight: failed ? undefined : em * (typeof height === "number" ? height : between(height, width / em)) }}>{failed && <p>The replies did not load. Reload the page to try again.</p>}</div>;
}

export const Tag = ({ tone, children }: { tone?: Tone; children: ReactNode }) => <span className="fg-tag" data-tone={tone}>{children}</span>;
export const Square = ({ tone, full, lit }: { tone: Tone; full: boolean; lit?: boolean }) => <i className="fg-square" data-tone={tone} data-full={full || undefined} data-lit={lit || undefined} aria-hidden="true" />;
/** A count that opens the replies behind it. */
export const Opens = ({ set, id, children, className = "", tone, says }: { set: string; /** The name for a screen reader, where the words alone say too little. */ says?: string; id?: string; tone?: Tone; className?: string; children: ReactNode }) => (
  <button type="button" className={`fg-opens ${className}`} data-tone={tone} aria-label={says} onClick={() => openReplies(set, id)}>{children}</button>
);

export interface Layout { pitch: number; size: number; xs: number[]; width: number; spans: [number, number][] }
/** Places groups of squares on whole pixels of the screen. What is left over goes into the gaps between groups, up to a limit. */
export function layout(width: number, groups: number[], { gap = 8, most = 14, total = groups.reduce((a, b) => a + b, 0), gaps = groups.length - 1, dots = window.devicePixelRatio || 1 } = {}): Layout {
  const step = 1 / Math.max(1, Math.round(dots)), snap = (x: number) => Math.floor(x / step + 1e-6) * step;
  const pitch = Math.max(step, Math.min(most, snap((width - gaps * gap) / total)));
  const space = gaps ? Math.min(gap * 2, snap((width - pitch * total) / gaps)) : 0, line = Math.max(1, snap(pitch * 0.2)), size = pitch - line;
  const xs: number[] = [], spans: [number, number][] = [];
  // One gap stands for all the gaps where a set has fewer groups, so that two sets end at the same place.
  const between = groups.length > 1 ? (space * gaps) / (groups.length - 1) : 0;
  let x = 0;
  groups.forEach((n, g) => { if (g) x += between; const from = x; for (let i = 0; i < n; i++) { xs.push(x); x += pitch; } spans.push([from, Math.max(from, x - line)]); });
  return { pitch, size, xs, width: Math.max(0, x - line), spans };
}

/**
 * Rows of squares with one column for each case. Pointing takes the nearest column. It is one stop for the keyboard: the arrows
 * move, Enter opens. To a screen reader it is one control that names the case, with a sentence for the whole.
 */
export function Squares({ items, rows, at, mark, onAt, onOpen, place, says, value, lit, over, nameless, between = 4, faint, part }: {
  items: One[]; rows: { tone: Tone | ((i: number) => Tone); full: (i: number) => boolean }[]; place: Layout; between?: number; faint?: boolean;
  /** The column pointed at, and the case that the open replies show. */ at?: number; onAt?: (i?: number) => void; lit?: string; /** A column with a quiet ring while nothing is pointed at. */ mark?: string;
  /** What the name over the marked column says while no other column has one. A press on it opens that column. */ over?: string; /** The drawing shows the name elsewhere. The words of `over` stay. */ nameless?: boolean;
  onOpen?: (i: number) => void; says: string; value?: (i: number) => string;
  /** The names by which a step of a guide finds the square of a column in a row. The marked column is also `mark`. */ part?: (i: number, row: number) => string;
}) {
  const box = useRef<HTMLDivElement>(null), seen = useSeen(box), { size, xs, width } = place, height = rows.length * size + (rows.length - 1) * between, pad = 3;
  const near = (x: number) => { const from = x - box.current!.querySelector("svg")!.getBoundingClientRect().left - pad - size / 2; let best = 0; xs.forEach((v, i) => { if (Math.abs(v - from) < Math.abs(xs[best] - from)) best = i; }); return best; };
  const chosen = items.findIndex((c) => c.id === lit), quiet = items.findIndex((c) => c.id === mark), y = (r: number) => r * (size + between);
  /** The column last opened, where the keyboard starts again once the replies close. */
  const last = useRef<number>(undefined), open = (i: number) => { last.current = i; onOpen?.(i); };
  /** Where the arrows start. */
  const rest = at ?? (chosen >= 0 ? chosen : Math.max(0, quiet));
  const move = (e: PointerEvent) => onAt?.(near(e.clientX));
  const key = (e: KeyboardEvent) => {
    const now = rest, end = items.length - 1;
    const to = { ArrowRight: now + 1, ArrowUp: now + 1, ArrowLeft: now - 1, ArrowDown: now - 1, Home: 0, End: end }[e.key];
    if (to !== undefined) { e.preventDefault(); onAt?.(Math.min(end, Math.max(0, to))); }
    else if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(now); }
  };
  /** Empty squares keep a clear middle where they are small. */
  const line = size < 6 ? Math.max(0.7, 1 / (window.devicePixelRatio || 1)) : 1;
  const cell = (i: number, r: number) => {
    const { tone, full } = rows[r], key = `${r}-${i}`, t = typeof tone === "function" ? tone(i) : tone, name = part && `${part(i, r)}${i === quiet ? " mark" : ""}`;
    return full(i) ? <rect key={key} data-part={name} data-tone={t} data-full x={xs[i]} y={y(r)} width={size} height={size} /> : <rect key={key} data-part={name} data-tone={t} x={xs[i] + line / 2} y={y(r) + line / 2} width={size - line} height={size - line} strokeWidth={line} />;
  };
  /** A chosen square stands clear of its neighbours: the ground shows between it and its line. */
  const out = Math.min(2.5, Math.max(1.5, size / 4));
  const ring = (i: number, kind: string) => i >= 0 && rows.map((_, r) => <rect key={`${kind}${r}`} className="fg-ring" data-part={kind === "mark" ? "mark" : undefined} data-kind={kind} x={xs[i] - out} y={y(r) - out} width={size + 2 * out} height={size + 2 * out} />);
  const art = (
    <svg width={width + pad * 2} height={height + pad * 2} viewBox={`${-pad} ${-pad} ${width + pad * 2} ${height + pad * 2}`} aria-hidden="true">
      <g className="fg-fill" data-seen={seen || undefined} opacity={faint ? 0.42 : undefined}>
        {rows.map((_, r) => items.map((_, i) => cell(i, r)))}
      </g>
      {(nameless || (at === undefined && chosen < 0)) && ring(quiet, "mark")}
      {ring(chosen, "halo")}
      {chosen >= 0 && rows.map((_, r) => cell(chosen, r))}
      {ring(chosen, "lit")}
      {at !== undefined && at !== chosen && ring(at, "at")}
    </svg>
  );
  const css = { margin: `${-pad}px ${-pad}px` };
  if (!onOpen) return <div ref={box} className="fg-squares" role="img" aria-label={says} style={css}>{art}</div>;
  // The name stands over its column. It starts at its left edge over the first column and ends at its right edge over the last, so it stays inside the row.
  const now = rest, own = over && quiet >= 0 ? quiet : -1, named = nameless ? own : at ?? (chosen >= 0 ? chosen : own), middle = named >= 0 ? xs[named] + size / 2 : 0, ownWords = nameless || (at === undefined && chosen < 0);
  return (
    <div className="fg-field" style={{ width }}>
      {named >= 0 && <div className="fg-over" data-part={ownWords ? "mark" : undefined} data-quiet={ownWords || undefined}>
        <i style={{ left: middle }} />
        {ownWords ? <button type="button" className="fg-opens" style={{ left: middle, translate: `${(-100 * middle) / width}%` }} onClick={() => onOpen(named)}>{over}</button>
          : <span style={{ left: middle, translate: `${items.length > 1 ? (-100 * middle) / width : 0}%` }}>{items[named].name}</span>}
      </div>}
      <div ref={box} className="fg-squares" data-opens style={{ ...css, width: width + pad * 2, ["--reach" as string]: `${Math.max(0, (24 - height) / 2)}px` }}
        role="slider" tabIndex={0} aria-label={says} aria-valuemin={1} aria-valuemax={items.length} aria-valuenow={now + 1} aria-valuetext={value?.(now) ?? items[now]?.name}
        onPointerMove={move} onPointerDown={move} onPointerLeave={() => onAt?.(undefined)} onClick={(e) => open(near(e.clientX))} onKeyDown={key}
        onFocus={(e) => { if (e.currentTarget.matches(":focus-visible")) onAt?.(last.current ?? now); }} onBlur={() => onAt?.(undefined)}>
        {art}
      </div>
    </div>
  );
}
