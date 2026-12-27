// One square for each reply. In a comparison each request is a column, and its squares stand one above the other.
import { useCallback, useRef, useState, type CSSProperties, type KeyboardEvent, type MouseEvent } from "react";
import { rowCount, type Entry, type Group, type Laid } from "./sets";
import { SAYS } from "./words";

/** "describe a decision" for several replies, and "describes a decision" for one. */
const single = (s: string) => s.replace(/^(mention|describe|gain|lose|hold|say|present|omit|rule|allow|give)\b/, "$1s").replace(/^discuss\b/, "discusses").replace(/^do\b/, "does").replace(/^are\b/, "is").replace(/ and state\b/, " and states");
const chunks = <T,>(all: T[], n: number): T[][] => Array.from({ length: Math.ceil(all.length / n) }, (_, i) => all.slice(i * n, (i + 1) * n));

/** `w` is the width that the squares have, and `rem` the size of the page's type. */
export function Squares({ laid, at, choose, w, rem }: { laid: Laid; at?: string; choose(id: string, byKey?: boolean): void; w: number; rem: number }) {
  const box = useRef<HTMLDivElement>(null), [over, setOver] = useState<{ e: Entry; x: number } | null>(null);
  const { set, rows, groups, blocks } = laid, part = set.part ? set.parts[set.part] : undefined, two = rows.length > 1, models = !two && set.by === "block", long = models && (w - 11.2 * rem) / 60 >= 0.6 * rem;
  const narrow = w < 27 * rem, counts = two && set.by !== "pair", above = counts && narrow, beside = (models || set.by === "summary") && !narrow;
  const side = counts ? (above ? 0 : 10.8 * rem) : two ? 6.3 * rem : long ? 11.6 * rem : beside ? (models ? 11.6 : 17.8) * rem : 0, most = Math.max(...groups.map((g) => g.entries.length));
  const room = w - side, fits = (n: number, least: number) => room / n >= least * rem;
  const cols = long ? 60 : set.by === "summary" ? (fits(most, 0.62) ? Math.max(most, 20) : fits(30, 0.62) ? 30 : 20) : set.by === "pair" && fits(45, 0.66) ? 45 : fits(30, 0.62) ? 30 : 20, pitch = Math.min((models ? 0.78 : 1.05) * rem, Math.floor((10 * room) / cols) / 10);
  const style = { "--p": `${pitch}px`, "--side": `${side}px`, "--h": long ? `max(${pitch}px, 1.05rem)` : `${pitch}px` } as CSSProperties;
  /** The rows of each group have their names beside the first of them, and a set of replies has the counts there too. */
  const named = (line: number) => two && !above && line === 0;
  /** A version whose replies nobody judged has no count. */
  const countIn = (i: number, id: string) => { const n = rowCount(laid, i, set.by === "block" ? Number(id) : undefined); return n.endsWith(" of 0") ? SAYS.unjudged : n; };
  const label = (i: number, id: string) => { const v = blocks[0].versions[i]; return <span key={v.row}><span>{v.row}</span>{counts && <b data-tone={v.tone}>{countIn(i, id)}</b>}</span>; };
  const show = useCallback((e: Entry, el: HTMLElement) => { const a = el.getBoundingClientRect(), b = box.current!.getBoundingClientRect(); setOver({ e, x: a.left + a.width / 2 - b.left }); }, [box]);
  const key = (ev: KeyboardEvent) => {
    const all = [...box.current!.querySelectorAll<HTMLElement>("[data-id]")], now = all.findIndex((x) => x.dataset.id === at);
    let to: HTMLElement | undefined;
    if (ev.key === "ArrowRight") to = all[now + 1]; else if (ev.key === "ArrowLeft") to = all[now - 1];
    else if (ev.key === "Home") to = all[0]; else if (ev.key === "End") to = all.at(-1);
    else if (ev.key === "ArrowUp" || ev.key === "ArrowDown") {
      const a = all[now].getBoundingClientRect(), sign = ev.key === "ArrowUp" ? -1 : 1;
      let best = Infinity;
      for (const x of all) { const b = x.getBoundingClientRect(), dy = sign * (b.top - a.top); if (dy < a.height / 2) continue; const far = dy * 40 + Math.abs(b.left - a.left); if (far < best) { best = far; to = x; } }
    } else return;
    ev.preventDefault();
    if (!to) return;
    choose(to.dataset.id!, true);
    to.focus({ preventScroll: true }); to.scrollIntoView({ block: "nearest" });
  };
  /** A press between two squares takes the nearer one. */
  const near = (ev: MouseEvent) => {
    if ((ev.target as HTMLElement).closest("button") || (ev.target as HTMLElement).closest("p")) return;
    let best = 1.25 * rem, to: string | undefined;
    for (const x of box.current!.querySelectorAll<HTMLElement>("[data-id]")) { const b = x.getBoundingClientRect(), far = Math.hypot(Math.max(b.left - ev.clientX, 0, ev.clientX - b.right), Math.max(b.top - ev.clientY, 0, ev.clientY - b.bottom)); if (far < best) { best = far; to = x.dataset.id; } }
    if (to) choose(to);
  };
  const column = (e: Entry) => (
    <button key={e.id} type="button" className="ev-sq" data-id={e.id} data-lit={e.lit || undefined} aria-current={e.id === at || undefined} tabIndex={e.id === at ? 0 : -1} aria-label={`${e.case.name}${e.id.includes("/") ? `, ${e.id.split("/")[0]}` : ""}`}
      onClick={() => choose(e.id)} onPointerEnter={(ev) => ev.pointerType === "mouse" && show(e, ev.currentTarget)} onPointerLeave={() => setOver(null)}>
      {rows.map((i) => <i key={i} data-tone={blocks[e.block].versions[i].tone} data-filled={e.filled[i] || undefined} data-out={"o.xa".includes(e.codes[i]) || (!e.counted && !two) || undefined} />)}
    </button>
  );
  /** The groups of a plain set follow one another without a gap, so that its filled squares are one block. */
  const strips: (Omit<Group, "id"> & { id: string })[] = set.by === "reply" ? [{ id: "all", entries: groups.filter((g) => !g.out).flatMap((g) => g.entries) }, ...groups.filter((g) => g.out)] : groups;
  const title = (g: Group) => {
    const unread = g.entries.filter((e) => !e.codes.includes("o")).length;
    if (g.out && unread && g.entries.length === laid.entries.length) return null;
    if (g.out && unread) return <>{SAYS.outBoth(g.entries.length)}</>;
    if (g.out) return <>{two ? SAYS.outPairs(g.entries.length) : SAYS.out(g.entries.length)}</>;
    if (!g.name) return null;
    if (g.share && counts) return <span>{g.name}</span>;
    if (part?.count === "lit" && g.share) return <><span>{g.name}</span> <b>{g.entries.filter((e) => e.lit).length}</b></>;
    if (set.by === "summary") return <><span>{g.name}</span> <b>{g.entries.length}</b></>;
    return g.share ? <><span>{g.name}</span> <b>{g.share.k} of {g.share.n}</b></> : <><b>{g.entries.length}</b> <span>{g.entries.length === 1 ? single(g.name) : g.name}</span></>;
  };
  return (
    <div ref={box} className="ev-squares" style={style} role="group" aria-label={SAYS.squares} data-by={set.by} data-beside={(long ? "long" : beside) || undefined} data-two={two || undefined} data-counts={counts || undefined} onKeyDown={key} onClick={near}>
      {strips.filter((g) => g.entries.length).map((g) => (
        <div key={g.id} className="ev-group" data-lit={g.entries.some((e) => e.lit) || undefined}>
          {title(g) && <p className="ev-group__name">{title(g)}</p>}
          {above && !g.out && <div className="ev-rows ev-rows--above">{rows.map((i) => label(i, g.id))}</div>}
          <div className="ev-lines">
            {chunks(g.entries, cols).map((line, i) => (
              <div key={i} className="ev-line" data-named={(named(i) && !g.out) || undefined}>
                {side > 0 && two && <span className="ev-rows">{named(i) && !g.out && rows.map((k) => label(k, g.id))}</span>}
                {line.map(column)}
              </div>
            ))}
          </div>
        </div>
      ))}
      {over && <span className="ev-tip" aria-hidden="true" style={over.x > w / 2 ? { right: Math.max(0, w - over.x - 4.5 * rem) } : { left: Math.max(0, over.x - 4.5 * rem) }}>{over.e.case.name}</span>}
    </div>
  );
}
