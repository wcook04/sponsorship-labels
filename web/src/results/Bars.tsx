// The chart of every step: one row for each model or label, one column for each condition, and a bar on the same scale from 0 to 100% in each.
// It is set in HTML, so its type is never scaled, and columns that do not fit go into a second band under the first. A bar opens its replies.
import { Fragment, type PointerEvent, type ReactNode } from "react";
import { tip, useSize, zoom } from "../chart";
import { of, PART, percent } from "../copy";
import type { Tone } from "../study/prompt";
import type { Share } from "../study/score";
import "./bars.css";

export interface Part { k: number; name: string; look: "solid" | "light" | "yes" | "neither" | "no" | "L" | "T" | "W" | "N" | "C" | "D" | "F" | "I" | "U" | "V" }
export interface Cell { share: Share; /** The page of its replies, where one page has them all. */ to?: string; tone: Tone; says: string; /** Counts that stand one after the other in the bar. */ parts?: Part[]; /** The share of each model, as thin lines. */ each?: number[] }
export interface Row { id: string; name: string; /** A line above the row, with its words. */ over?: string }
export interface Col { id: string; name: string; tone?: Tone }

export function Bars({ rows, cols, cell, x, y, inside = false }: { rows: Row[]; cols: Col[]; cell(row: string, col: string): Cell | string | null; x: string; y: string; /** The parts of a bar carry their names, and the bar is the whole. */ inside?: boolean }) {
  const [box, { w }] = useSize(), each = rows.some((r) => cols.some((c) => { const it = cell(r.id, c.id); return typeof it === "object" && (it?.each?.length ?? 0) > 1; }));
  // On a narrow page a long name stands above its bar, if the chart has one column.
  const z = zoom(), stack = cols.length === 1 && w < 560 && rows.some((r) => r.name.length > 20), named = stack ? 0 : Math.min(w * (cols.length === 1 && w > 560 ? 0.48 : 0.36), z * (34 + 7.4 * Math.max(...rows.map((r) => r.name.length)))), room = w - named, least = z * (w < 560 ? 104 : 118);
  const per = Math.max(1, Math.min(cols.length, Math.floor(room / least))), across = cols.length > per ? Math.ceil(cols.length / Math.ceil(cols.length / per)) : per, counts = room / across >= 205 * z;
  const bands = Array.from({ length: Math.ceil(cols.length / across) }, (_, i) => cols.slice(i * across, (i + 1) * across));
  return (
    <div ref={box} className="bars" data-inside={inside || undefined} data-counts={counts || undefined} data-few={rows.length < 7 || undefined} data-each={each || undefined} data-stack={stack || undefined}>
      {w > 0 && bands.map((band) => (
        <div key={band[0].id} className="bars__band" style={{ gridTemplateColumns: `${named}px repeat(${across}, minmax(0, 1fr))`, gridTemplateRows: `auto ${rows.map((r) => `${r.over ? "auto " : ""}${stack ? "auto " : ""}minmax(min-content, 1fr)`).join(" ")} auto` }}>
          <span className="bars__y">{y}</span>
          {!stack && band.map((c) => <span key={c.id} className="bars__col" data-tone={c.tone}>{c.tone && <i className="swatch" data-tone={c.tone} />}{c.name}</span>)}
          {Array.from({ length: across - band.length }, (_, i) => <span key={i} />)}
          {rows.map((r) => (
            <Fragment key={r.id}>
              {r.over && <span className="bars__over">{r.over}</span>}
              <span className="bars__row">{r.name}</span>
              {band.map((c) => { const it = cell(r.id, c.id); return <One key={c.id} it={it} name={`${r.name}${c.name ? `, ${c.name}` : ""}`} counts={counts} inside={inside} px={room / across / z - 42} />; })}
              {Array.from({ length: across - band.length }, (_, i) => <span key={i} />)}
            </Fragment>
          ))}
          <span />
          {band.map((c) => <span key={c.id} className="bars__ticks" aria-hidden="true"><span className="bars__scale">{(room / across < 150 ? [0, 100] : [0, 50, 100]).map((t) => <i key={t} style={{ left: `${t}%` }}>{t}%</i>)}</span></span>)}
          {Array.from({ length: across - band.length }, (_, i) => <span key={i} />)}
        </div>
      ))}
      <p className="bars__x" style={{ paddingLeft: named }}>{x}</p>
    </div>
  );
}

function One({ it, name, counts, inside, px }: { /** Words stand in place of a bar that is not there. */ it: Cell | string | null; name: string; counts: boolean; inside: boolean; /** The width of the scale. */ px: number }) {
  if (!it || typeof it === "string") return <span className="bars__cell bars__none"><span className="bars__scale"><small>{it ?? PART.none}</small></span></span>;
  const { share, parts } = it, whole = share.n || 1, end = inside || (it.each && it.each.length > 1) ? 100 : (100 * share.k) / whole;
  const body: ReactNode = <><b>{name}</b><br />{it.says}{it.to && <><br />{PART.open}</>}</>;
  let at = 0;
  const bar = (
      <span className="bars__scale">
        {(parts ?? [{ k: share.k, name: "", look: "solid" as const }]).map((p) => {
          const left = at, wide = (100 * p.k) / whole;
          at += wide;
          return p.k > 0 && <span key={p.name} className="bars__bar" data-look={p.look} style={{ left: `${left}%`, width: `${wide}%` }}>{inside && <span className="bars__in">{(wide / 100) * px > 8 * (p.name.length + 3) + 8 && <span>{p.name} </span>}{(wide / 100) * px > 9 * String(p.k).length + 2 && p.k}</span>}</span>;
        })}
        {it.each && it.each.length > 1 && it.each.map((v, i) => <i key={i} className="bars__each" style={{ left: `${v}%` }} />)}
        <span className="bars__value" style={{ left: `${end}%` }}>{inside ? <span>{share.n}</span> : <><b>{percent(share)}</b>{counts && <span> {of(share)}</span>}</>}</span>
      </span>
  );
  const mouse = { onPointerMove: (e: PointerEvent) => e.pointerType === "mouse" && tip.show(e, body), onPointerLeave: tip.hide };
  if (!it.to) return <span className="bars__cell" role="img" data-tone={it.tone} aria-label={`${name}: ${it.says}`} {...mouse}>{bar}</span>;
  return <a className="bars__cell" href={it.to} data-tone={it.tone} aria-label={`${name}: ${it.says} ${PART.open}`} {...mouse} onFocus={(e) => e.currentTarget.matches(":focus-visible") && tip.show(e.currentTarget, body)} onBlur={tip.hide}>{bar}</a>;
}
