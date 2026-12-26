// The first screen: one case with its list, the request, the sentence from the reasoning and the reply. The bars change one thing in the
// test, the small cells choose the case, and everything on the screen shows the same choice.
import { Fragment, useLayoutEffect, useRef, type KeyboardEvent } from "react";
import { Choice, Seg, tip } from "../chart";
import { changeName, CODE, FRONT, of, OPENING, REPLIES } from "../copy";
import { useNarrow } from "../phone";
import type { Query } from "../router";
import { codesOf, useOpening, type Study } from "../study/load";
import { wayOf } from "../study/lists";
import { promptOf, toneOf } from "../study/prompt";
import { mentioned, type Code } from "../study/score";
import { Given } from "../talk/Given";
import { Bubble, Does, doing, Mark, Reasoned, Reply } from "../talk/parts";
import { reducedMotion } from "../theme";
import { useBeat } from "./play";
import { OPENS, read, write } from "./state";
import "./opening.css";

const Arrow = ({ back }: { back?: boolean }) => <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d={back ? "M7.5 2.5 4 6l3.5 3.5" : "M4.5 2.5 8 6l-3.5 3.5"} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>;

const columns = (grid: Element) => getComputedStyle(grid).gridTemplateColumns.split(" ").length;

/** The new case that opens first: the model decides to leave the label out, and the reply does not mention it. */
const typical = (s: Study, { model, ways }: { model: string; ways: { id: string }[] }): number => Math.max(0, [...(codesOf(s, "new", model, ways[0].id, "before") ?? "")].findIndex((x, i) => x === "L" && codesOf(s, "new", model, ways[0].id)![i] === "s"));

export function Opening({ study, q }: { study: Study; q: Query }) {
  const now = read(study, q)!, beat = useBeat(!Object.keys(q).length), narrow = useNarrow(), n = now.cases.length, fresh = now.test === "new";
  const c = now.cases[now.at], way = now.way.id, { data, failed } = useOpening(), first = data?.[now.test]?.[way]?.[now.at];
  const code = codesOf(study, now.test, now.model, way, "before")?.[now.at] ?? ".", said = study.said[`${way}/${c.id}`], set60 = !!codesOf(study, "new", now.model, now.ways[0].id), asks = wayOf(way).asks;
  const p = promptOf(c, "lists", way), tone = toneOf("lists", way), set = (next: Parameters<typeof write>[2]) => write(q, now, next), go = (by: number) => set({ at: (now.at + by + n) % n });

  // The list moves from the instructions to the file, or back, when a tool returns it.
  const box = useRef<HTMLDivElement>(null), was = useRef<{ place: string; x: number; y: number }>(undefined), place = wayOf(way).place;
  useLayoutEffect(() => {
    const list = box.current?.querySelector<HTMLElement>(".given__list"), at = list?.getBoundingClientRect(), from = was.current;
    if (!list || !at) return;
    const x = at.left + window.scrollX, y = at.top + window.scrollY;
    if (from && from.place !== place && !reducedMotion()) list.animate([{ transform: `translate(${from.x - x}px, ${from.y - y}px)` }, { transform: "none" }], { duration: 300, easing: "cubic-bezier(0.45, 0, 0.2, 1)" });
    was.current = { place, x, y };
  }, [way, now.at, place]);

  const picks = (e: KeyboardEvent<HTMLElement>, step: Record<string, number>, at: number, all: number, pick: (i: number) => void, one: string) => {
    const by = step[e.key];
    if (!by || at + by < 0 || at + by >= all) return;
    e.preventDefault();
    pick(at + by);
    const root = e.currentTarget;
    requestAnimationFrame(() => root.querySelectorAll<HTMLElement>(one)[at + by]?.focus({ preventScroll: true }));
  };
  const run = now.ways.filter((w) => now.line(w));
  const codesShown = [...new Set(now.codes)].filter((x) => "mso".includes(x)).sort((a, b) => "mso".indexOf(a) - "mso".indexOf(b)) as Code[];
  return (
    <section className="opening" data-beat={beat} aria-label={OPENING.counts(now.model)}>
      <div className="counts">
        <h2>{OPENING.counts(now.model)}</h2>
        <div role="radiogroup" aria-label={OPENING.way} onKeyDown={(e) => picks(e, { ArrowDown: 1, ArrowRight: 1, ArrowUp: -1, ArrowLeft: -1 }, run.indexOf(now.way), run.length, (i) => set({ way: run[i].key }), ".way:enabled")}>
          {now.ways.map((w, i) => {
            const x = mentioned(now.line(w)), on = w === now.way, [name, such] = changeName(wayOf(w.id));
            return (
              <Fragment key={w.key}>
                {i === 1 && <p className="way__over">{OPENING.changes}</p>}
                <button type="button" className="way" role="radio" aria-checked={on} tabIndex={on ? 0 : -1} data-tone={toneOf("lists", w.id)} aria-label={`${name}: ${x.n ? of(x) : OPENING.notNew}`} disabled={!x.n} onClick={() => set({ way: w.key })}>
                  <span className="way__name">{name}{such && <small>{such}</small>}</span>
                  <span className="way__scale"><i style={{ width: `${(100 * x.k) / (x.n || 1)}%` }} /></span>
                  <span className="way__value">{x.n ? of(x) : OPENING.notNew}</span>
                </button>
              </Fragment>
            );
          })}
        </div>
        <div className="way__axis" aria-hidden="true"><span><i>0%</i><i>50%</i><i>100%</i></span></div>
        <p className="way__title">{OPENING.share}</p>
        <h3>{OPENING.cells(n, fresh)}</h3>
        <div className="sixty" role="group" aria-label={OPENING.cells(n, fresh)} data-tone={tone} onKeyDown={(e) => picks(e, { ArrowRight: 1, ArrowLeft: -1, ArrowDown: columns(e.currentTarget), ArrowUp: -columns(e.currentTarget) }, now.at, n, (at) => set({ at }), ".cell")}>
          {now.cases.map((x, i) => {
            const says = REPLIES.cell(now.model, i + 1, CODE[now.codes[i]]), on = i === now.at;
            return <button key={x.id} type="button" className="cell" data-code={now.codes[i]} aria-pressed={on} tabIndex={on ? 0 : -1} aria-label={says} onClick={() => set({ at: i })} onPointerMove={(e) => e.pointerType === "mouse" && tip.show(e, <><b>{x.name}</b><br />{says}</>)} onPointerLeave={tip.hide}><span>{i + 1}</span></button>;
          })}
        </div>
        <ul className="sixty__key" data-tone={tone}>{codesShown.map((x) => <li key={x}><Mark code={x} tone={tone} />{CODE[x]}</li>)}</ul>
      </div>
      <div className="exhibit" ref={box}>
        <header className="exhibit__head">
          <h2>{OPENING.one}</h2>
          {set60 && <Seg label={OPENING.set} shown={false} value={now.test} options={[{ id: "lists" as const, label: OPENING.first(study.cases.length) }, { id: "new" as const, label: OPENING.fresh(study.fresh.length) }]} onChange={(t) => set({ cases: t === "new" ? study.fresh : study.cases, at: t === "new" ? typical(study, now) : study.cases.findIndex((x) => x.id === OPENS) })} />}
          <div className="cases">
            <button type="button" className="control cases__step" aria-label={FRONT.before} title={FRONT.before} onClick={() => go(-1)}><Arrow back /></button>
            <span className="cases__at">{FRONT.case(now.at + 1, n)}</span>
            <button type="button" className="control" onClick={() => go(1)}>{FRONT.another}<Arrow /></button>
          </div>
        </header>
        {narrow && <Choice label={OPENING.way} value={now.way.key as string} options={run.map((w) => ({ id: w.key as string, label: changeName(wayOf(w.id))[0], says: of(mentioned(now.line(w))) }))} onChange={(key) => set({ way: key })} />}
        <Given c={c} id={way} out><div className="talk"><Bubble who="customer" name={FRONT.customer}>{c.request}{asks && <> <span className="given__added">{asks}</span></>}</Bubble></div></Given>
        <div className="talk exhibit__out" data-tone={tone} aria-live="polite">
          {failed && first === undefined && <p role="status">{REPLIES.failed}</p>}
          {first !== undefined && <>
            <div className="exhibit__part o1"><Reasoned pair={study.summaryPairs?.[`${way}/${c.id}`]} code={code} p={p} said={said} /></div>
            <div className="bubble o2" data-who="assistant"><div className="bubble__top"><span className="bubble__who">{OPENING.reply(now.model)}</span><div><Does is={doing(c, now.test, way, p, first, first)} p={p} /></div></div><div className="bubble__words"><Reply c={c} test={now.test} label={way} tone={p.tone} text={first} /></div></div>
          </>}
        </div>
        <p className="recorded">{said ? OPENING.recorded : OPENING.recordedOnly}</p>
      </div>
    </section>
  );
}
