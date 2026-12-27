// The Context tab: one to three points about the passage, and questions with short answers.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { reducedMotion } from "../theme";
import { DRAWINGS } from "../figures";
import { toneOf } from "../evidence/sets";
import { PANE } from "../copy";
import { hold, openReplies, openSource } from "../place";
import { curly } from "../study/curly";
import type { Context, Row, Source, Step } from "../types";
import { Html } from "./Html";
import { numberOf } from "./context";
import { partsOf, pointAt } from "./guide";
import { barFoot } from "./useFollow";

const Cite = ({ c, source, at }: { c: Context; source?: Source; at: string }) => {
  if (!source) return null;
  const n = String(numberOf(c, source));
  return <sup className="cite-n"><button type="button" aria-label={PANE.source(n)} title={source.title} onClick={() => openSource(n, at)}>{n}</button></sup>;
};
/** A sentence with its source number. The number stays on the line of the last word. */
const Said = ({ c, html: words, source, at }: { c: Context; html: string; source?: Source; at: string }) => {
  // A line does not break inside the name of a model, such as Phi-4.
  const html = words.replace(/(Phi|GPT)-(?=\d)/g, "$1-\u2060");
  let cut = html.search(/\s\S*$/);
  // A cut inside an element moves to before it.
  while (cut > 0 && html.slice(cut).split(/<\w/).length !== html.slice(cut).split("</").length) cut = html.lastIndexOf(" ", cut - 1);
  const end = html.slice(cut + 1), whole = !source || cut < 0;
  return whole ? <><Html as="span" html={html} /><Cite c={c} source={source} at={at} /></> : <><Html as="span" html={html.slice(0, cut + 1)} /><span className="nb"><Html as="span" html={end} /><Cite c={c} source={source} at={at} /></span></>;
};
const Opens = ({ to, at, words }: { to: { set: string; id?: string }; at: string; words: string }) => <button type="button" className="see" data-tone={toneOf(to.set)} onClick={() => openReplies(to.set, to.id, at)}>{words}</button>;

function Answer({ c, row, at }: { c: Context; row: Row; at: string }) {
  const Drawing = row.drawing ? DRAWINGS[row.drawing] : undefined;
  return (
    <div className="ask__a">
      {Drawing && <div className="ask__drawing"><Drawing /></div>}
      {row.html && <p><Said c={c} html={row.html} source={row.source} at={at} /></p>}
      {row.sums && <ul className="ask__sums">{row.sums.map((x) => <li key={x}>{x}</li>)}</ul>}
      {row.quote && <blockquote className="ask__quote"><p>“{curly(row.quote.text)}”</p><footer>{row.quote.by}{!row.html && <Cite c={c} source={row.source} at={at} />}</footer></blockquote>}
      {row.opens && <p><Opens to={row.opens} at={at} words={row.opens.words} /></p>}
    </div>
  );
}

/** Brings the marks of a step into sight where they are out of the window or under the sheet. */
function bringParts(at: string, show: string): void {
  const all = [...document.querySelectorAll(`[id="p-${at}"] :is(${partsOf(show)})`)].map((x) => x.getBoundingClientRect()), pane = document.querySelector(".pane")!.getBoundingClientRect();
  if (!all.length) return;
  const top = Math.min(...all.map((x) => x.top)), foot = Math.max(...all.map((x) => x.bottom)), high = barFoot() + 12, low = (pane.left < 4 ? pane.top : window.innerHeight) - 12;
  const by = top < high ? top - high : foot > low ? Math.min(foot - low, top - high) : 0;
  if (by) window.scrollBy({ top: by, behavior: reducedMotion() ? "instant" : "smooth" });
}
/** How to read a figure, step by step. A step that is pointed at lights its marks in the figure, and one that is pressed keeps them lit. */
function Guide({ steps, at }: { steps: Step[]; at: string }) {
  const [kept, keep] = useState<number>(), [over, setOver] = useState<number>(), on = over ?? kept, show = on === undefined ? undefined : steps[on].show;
  useEffect(() => { pointAt(show ? { at, show } : undefined); return () => pointAt(undefined); }, [at, show]);
  useEffect(() => {
    if (kept === undefined) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape" && !e.defaultPrevented) { e.preventDefault(); keep(undefined); } };
    window.addEventListener("keydown", key, true);
    return () => window.removeEventListener("keydown", key, true);
  }, [kept]);
  const press = (i: number) => {
    if (window.getSelection()?.isCollapsed === false) return;
    if (kept === i) { setOver(undefined); return keep(undefined); }
    keep(i); hold(at); bringParts(at, steps[i].show);
  };
  return (
    <ol className="steps" onPointerLeave={() => setOver(undefined)}>
      {steps.map((s, i) => (
        <li key={s.lead} className="step" data-on={on === i || undefined} onPointerEnter={(e) => { if (e.pointerType === "mouse") setOver(i); }} onClick={() => press(i)}>
          <button type="button" className="step__n" aria-pressed={kept === i} aria-label={PANE.step(i + 1)}>{i + 1}</button>
          <p><Html as="b" html={s.lead} /> <Html as="span" html={s.text} /></p>
        </li>
      ))}
    </ol>
  );
}

/** How the notes on a passage stood when a link in them was followed. The way back shows them so again. */
let left: { at: string; open: number[]; top: number } | undefined;
export const leave = (at: string, body: HTMLElement) => { left = { at, top: body.scrollTop, open: [...body.querySelectorAll(".ask__q")].flatMap((q, i) => (q.getAttribute("aria-expanded") === "true" ? [i] : [])) }; };
export const leftAt = (at: string) => (left?.at === at ? left : undefined);
export const forget = () => { left = undefined; };

export function ContextTab({ context: c, at }: { context: Context; at: string }) {
  // Where the notes leave more than a quarter of the pane empty, one answer is open from the start: the questions are tried in turn, and
  // the first answer that fits whole stays. `tried` counts them, and `last` is the one that was just opened.
  const [{ open, tried, last, seen }, set] = useState<{ open: number[]; tried: number; last?: number; seen?: number }>(() => { const was = leftAt(at); return was ? { open: was.open, tried: c.rows?.length ?? 0 } : { open: [], tried: 0 }; }), root = useRef<HTMLDivElement>(null), all = c.rows?.length ?? 0;
  useLayoutEffect(() => {
    const room = root.current!.parentElement!.clientHeight, high = root.current!.offsetHeight, late = last !== undefined && root.current!.querySelector("[data-waiting], .fg:empty");
    // The height of a drawing is known when its data are there and it has measured its width.
    if (late) { const wait = new MutationObserver(() => set({ open, tried, last, seen: (seen ?? 0) + 1 })); wait.observe(root.current!, { childList: true, subtree: true }); return () => wait.disconnect(); }
    if (last !== undefined && high > room) set({ open: open.filter((i) => i !== last), tried });
    else if (tried < all && !open.length && high < room * 0.75) set({ open: [...open, tried], tried: tried + 1, last: tried });
    else if (tried < all || last !== undefined) set({ open, tried: all });
  }, [open, tried, last, seen, all]);
  /** Opens or closes an answer, and brings an opened one into sight. */
  const press = (el: HTMLElement, i: number) => {
    const opens = !open.includes(i);
    set({ open: opens ? [...open, i] : open.filter((x) => x !== i), tried: all });
    if (opens) requestAnimationFrame(() => {
      const body = root.current?.parentElement;
      if (!body) return;
      const a = el.getBoundingClientRect(), b = body.getBoundingClientRect(), over = a.bottom - b.bottom + 8;
      if (over > 0) body.scrollBy({ top: Math.min(over, a.top - b.top - 4), behavior: reducedMotion() ? "instant" : "smooth" });
    });
  };
  return (
    <div className="view context" ref={root}>
      {c.guide && <Guide steps={c.guide} at={at} />}
      {!!c.points.length && <ul className="bullets" data-one={c.points.length === 1 || undefined}>
        {c.points.map((p, i) => (
          <li key={p.lead} data-note={p.words ? `${at}-${i}` : undefined}>
            <Html as="b" html={p.lead} /> <Said c={c} html={p.text} source={p.source} at={at} />
            {p.opens && <> <Opens to={p.opens} at={at} words={p.opens.id ? PANE.reply : PANE.replies} /></>}
          </li>
        ))}
      </ul>}
      {!!c.rows?.length && (
        <div className="asks">
          {c.rows.map((r, i) => (
            <div key={r.q} className="ask" data-open={open.includes(i) || undefined}>
              <button type="button" className="ask__q" aria-expanded={open.includes(i)} onClick={(e) => press(e.currentTarget.parentElement!, i)}><span className="ask__mark" aria-hidden="true" /><Html as="span" className="ask__text" html={r.q} /></button>
              {open.includes(i) && <Answer c={c} row={r} at={at} />}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
