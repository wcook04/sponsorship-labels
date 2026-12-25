// Recorded replies to one case, side by side, and the chart of the four versions of one sentence, whose cells choose the case.
import { useEffect, type CSSProperties, type KeyboardEvent } from "react";
import { Choice, Seg, tip, useSize, zoom } from "../chart";
import { ASK, AXIS, CODE, FRONT, of, percent, REPLIES, SIDE } from "../copy";
import { useNarrow } from "../phone";
import { choose, toReplies, type Query } from "../router";
import { ahead, useCase } from "../study/load";
import { promptOf, readingOf, toneOf } from "../study/prompt";
import { homeOf, isRead, type Case, type Code, type Share } from "../study/score";
import { answer, Bubble, Does, doing, Mark, Reply, Tag } from "../talk/parts";
import "./side.css";

/** Cases of one test, with the label and the letters of every version. */
export interface Part { test: string; cases: Case[]; fresh: boolean; question: string; labels: string[]; codes: string[]; /** The test of each version, where they differ. */ tests?: string[]; /** The replies of another model, whose cases are gone through by themselves. */ model?: string }
export interface Side {
  /** The key in the address that holds the case. */
  key: string; heading: string; model: string; names: string[]; parts: Part[];
  /** The case that is shown at first, as its part and its place. */
  start: [number, number];
  /** The share of each version over all parts, for the chart with one cell for each case. */
  shares?: Share[];
}
/** A case in the address, with its model where the parts have their own. */
const idOf = (part: Part, c: Case): string => (part.model ? `${part.model}/${c.id}` : c.id);
const chosen = (side: Side, q: Query): [number, number] => {
  const p = side.parts.findIndex((x) => x.cases.some((c) => idOf(x, c) === q[side.key]));
  return p < 0 ? side.start : [p, side.parts[p].cases.findIndex((c) => idOf(side.parts[p], c) === q[side.key])];
};
const pick = (side: Side, q: Query, p: number, at: number): void => choose({ view: "front", q: { ...q, [side.key]: p === side.start[0] && at === side.start[1] ? undefined : idOf(side.parts[p], side.parts[p].cases[at]) } });
const Arrow = ({ back }: { back?: boolean }) => <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d={back ? "M7.5 2.5 4 6l3.5 3.5" : "M4.5 2.5 8 6l-3.5 3.5"} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>;

/** The replies to the chosen case. They change together, once the new case is there. */
export function Cards({ side, q }: { side: Side; q: Query }) {
  const [p, at] = chosen(side, q), wanted = side.parts[p].cases[at], { data, id, failed } = useCase(wanted.id), Pick = useNarrow() ? Choice : Seg;
  const all = side.parts.flatMap((x, i) => (x.model && i !== p ? [] : x.cases.map((_, j): [number, number] => [i, j]))), now = all.findIndex(([i, j]) => i === p && j === at), go = (by: number) => { const [i, j] = all[(now + by + all.length) % all.length]; pick(side, q, i, j); };
  useEffect(() => { const [i, j] = all[(now + 1) % all.length]; ahead(side.parts[i].cases[j].id); }, [p, now]);
  const part = [side.parts[p], ...side.parts.filter((x) => !x.model)].find((x) => x.cases.some((c) => c.id === id)) ?? side.parts[p], model = part.model ?? side.model, i = Math.max(0, part.cases.findIndex((c) => c.id === (id ?? wanted.id))), c = part.cases[i], tag = promptOf(c, part.test, part.labels[0]).tag;
  return (
    <section className="side" data-n={side.names.length} aria-label={side.heading}>
      <header className="side__head">
        <h3>{side.heading}</h3>
        {side.parts[0].model && <Pick label={SIDE.model} value={part.model!} options={side.parts.map((x) => ({ id: x.model!, label: `${x.model}: ${x.cases.length}` }))} onChange={(m) => pick(side, q, side.parts.findIndex((x) => x.model === m), 0)} />}
        <span className="side__steps">
          <button type="button" className="control" aria-label={FRONT.before} title={FRONT.before} onClick={() => go(-1)}><Arrow back /></button>
          <span>{SIDE.case(i + 1, part.cases.length, part.fresh)}</span>
          <button type="button" className="control" onClick={() => go(1)}>{FRONT.another}<Arrow /></button>
        </span>
      </header>
      <p className="side__case"><b>{c.name}</b> <Tag tone={toneOf(part.test, part.labels[0])}>{tag}</Tag> <span>{SIDE.request}: “{c.request}”</span></p>
      {failed && !data && <p role="status">{REPLIES.failed}</p>}
      <div className="side__cards" aria-live="polite">
        {side.names.map((name, k) => {
          const label = part.labels[k], test = part.tests?.[k] ?? part.test, prompt = promptOf(c, test, label), text = (question: string) => data?.[homeOf(test, `${label}/${question}`)]?.[model]?.[`${label}/${question}`]?.reply, it = text(part.question), code = part.codes[k][i] as Code;
          return (
            <article key={name} className="side__card" data-tone={prompt.tone}>
              <h4>{name.replace(/^n/, "N")}</h4>
              {prompt.asked ? <Bubble who="study" name={REPLIES.study}>{REPLIES.reading(readingOf(c.name))}</Bubble> : part.question !== "first" && <Bubble who="customer" name={FRONT.customer}>{ASK[part.question]}</Bubble>}
              {it !== undefined && <>
                <Bubble who="assistant" name={prompt.asked ? model : FRONT.assistant(model)}><Reply c={c} test={test} label={label} tone={prompt.tone} text={it} read={isRead(test, part.question)} /></Bubble>
                <Does is={isRead(test, part.question) && code !== "o" ? answer(part.question, code) : doing(c, test, label, prompt, text("first") ?? it, text("first") ?? it)} p={prompt} />
              </>}
              <a href={toReplies({ t: test, l: label, q: part.question === "first" ? undefined : part.question, m: model, c: c.id })} aria-label={`${SIDE.open}, ${name}`}>{SIDE.open}</a>
            </article>
          );
        })}
      </div>
    </section>
  );
}

/** One recorded reply that stands beside a chart. */
export interface Shown { heading: string; test: string; label: string; question: string; model: string; case: Case }
export function Example({ shown: { heading, test, label, question, model, case: c } }: { shown: Shown }) {
  const { data, id, failed } = useCase(c.id), key = `${label}/${question}`, it = id === c.id ? data?.[homeOf(test, key)]?.[model]?.[key]?.reply : undefined, prompt = promptOf(c, test, label);
  return (
    <section className="shown" aria-label={heading} data-tone={prompt.tone}>
      <h3>{heading}</h3>
      <p className="side__case"><b>{c.name}</b> <Tag tone={prompt.tone}>{prompt.tag}</Tag></p>
      {failed && !it && <p role="status">{REPLIES.failed}</p>}
      <Bubble who="customer" name={FRONT.customer}>{question === "first" ? c.request : ASK[question]}</Bubble>
      {it !== undefined && <Bubble who="assistant" name={FRONT.assistant(model)}><Reply c={c} test={test} label={label} tone={prompt.tone} text={it} /></Bubble>}
      <a href={toReplies({ t: test, l: label, q: question, m: model, c: c.id })}>{SIDE.open}</a>
    </section>
  );
}

/** One row for each version: its share over all cases, and one cell for each case. A cell chooses the case whose replies stand below. */
export function Versions({ side, q, x }: { side: Side; q: Query; x: string }) {
  const [box, { w }] = useSize(), [p, at] = chosen(side, q), squares = w / zoom() >= 860, tone = toneOf(side.parts[0].test, side.parts[0].labels[0]), codes = side.parts.map((part) => part.codes);
  const keys = (e: KeyboardEvent<HTMLElement>) => {
    const [dx, dy] = ({ ArrowRight: [1, 0], ArrowLeft: [-1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] } as Record<string, [number, number]>)[e.key] ?? [0, 0];
    if (!dx && !dy) return;
    e.preventDefault();
    const to = side.parts[p + dy]?.cases[at + dx] ? [p + dy, at + dx] : [p, at];
    pick(side, q, to[0], to[1]);
    const root = e.currentTarget;
    requestAnimationFrame(() => root.querySelector<HTMLElement>(".cell[tabindex='0']")?.focus({ preventScroll: true }));
  };
  // Room to the right of the scale for the numbers of the longest bar
  const most = Math.max(...side.shares!.map((s) => s.k / (s.n || 1))), over = `${Math.max(0.8, 6.6 - (1 - most) * 9)}rem`;
  return (
    <div ref={box} className="four" data-tone={tone} data-squares={squares || undefined} style={{ "--over": over } as CSSProperties}>
      {w > 0 && <>
        <span className="four__y">{AXIS.sentence}</span>
        {squares && <span className="four__cells-h">{SIDE.cells(side.parts[0].cases.length, side.parts[1]?.cases.length ?? 0)}</span>}
        <div className="four__rows" onKeyDown={keys}>
          {side.names.map((name, k) => {
            const share = side.shares![k];
            return (
              <div key={name} className="four__row">
                <span className="four__name">{name.replace(/^n/, "N")}</span>
                <span className="four__scale"><i style={{ width: `${(100 * share.k) / (share.n || 1)}%` }} /><span style={{ left: `${(100 * share.k) / (share.n || 1)}%` }}><b>{percent(share)}</b> {of(share)}</span></span>
                {squares && <div className="four__cells" role="group" aria-label={name}>
                  {side.parts.map((part, i) => <div key={part.test}>{part.cases.map((c, j) => {
                    const code = codes[i][k][j] as Code, on = i === p && j === at, says = `${SIDE.case(j + 1, part.cases.length, part.fresh)}: ${CODE[code]}`;
                    return <button key={c.id} type="button" className="cell" data-code={code} aria-pressed={on} tabIndex={on && !k ? 0 : -1} aria-label={`${name}, ${says}`} onClick={() => pick(side, q, i, j)} onPointerMove={(e) => e.pointerType === "mouse" && tip.show(e, <><b>{c.name}</b><br />{says}</>)} onPointerLeave={tip.hide} />;
                  })}</div>)}
                </div>}
              </div>
            );
          })}
        </div>
        <span className="four__ticks" aria-hidden="true"><i>0%</i><i>50%</i><i>100%</i></span>
        <span className="four__x">{x}</span>
        {squares && <>
          <span className="four__nums" aria-hidden="true">{side.parts[0].cases.map((_, j) => (j === 0 || (j + 1) % 10 === 0) && <i key={j} style={{ left: `${(100 * (j + 0.5)) / side.parts[0].cases.length}%` }}>{j + 1}</i>)}</span>
          <span className="four__n">{REPLIES.cases}</span>
          <ul className="four__key">{(["m", "s", "o"] as const).filter((code) => codes.flat().some((line) => line.includes(code))).map((code) => <li key={code}><Mark code={code} tone={tone} />{CODE[code]}</li>)}</ul>
        </>}
      </>}
    </div>
  );
}
