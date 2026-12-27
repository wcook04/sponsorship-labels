// The Context tab: one to three points about the passage, and questions with short answers.
import { useLayoutEffect, useRef, useState } from "react";
import { reducedMotion } from "../theme";
import { DRAWINGS } from "../figures";
import { toneOf } from "../evidence/sets";
import { PANE } from "../copy";
import { openReplies, openSource } from "../place";
import { curly } from "../study/curly";
import type { Context, Row, Source } from "../types";
import { Html } from "./Html";
import { numberOf } from "./context";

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

export function ContextTab({ context: c, at }: { context: Context; at: string }) {
  // Where the notes leave more than a quarter of the pane empty, one answer is open from the start: the questions are tried in turn, and
  // the first answer that fits whole stays. `tried` counts them, and `last` is the one that was just opened.
  const [{ open, tried, last, seen }, set] = useState<{ open: number[]; tried: number; last?: number; seen?: number }>({ open: [], tried: 0 }), root = useRef<HTMLDivElement>(null), all = c.rows?.length ?? 0;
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
      <ul className="bullets" data-one={c.points.length === 1 || undefined}>
        {c.points.map((p, i) => (
          <li key={p.lead} data-note={p.words ? `${at}-${i}` : undefined}>
            <Html as="b" html={p.lead} /> <Said c={c} html={p.text} source={p.source} at={at} />
            {p.opens && <> <Opens to={p.opens} at={at} words={p.opens.id ? PANE.reply : PANE.replies} /></>}
          </li>
        ))}
      </ul>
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
