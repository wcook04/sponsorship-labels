// Recorded replies to one case, side by side, and the chart of the four versions of one sentence, whose cells choose the case.
import { useEffect, type CSSProperties, type KeyboardEvent } from "react";
import { Choice, Seg, tip, useSize, zoom } from "../chart";
import { ASK, AXIS, CODE, FRONT, HEADINGS, of, percent, REPLIES, SIDE } from "../copy";
import { useNarrow } from "../phone";
import { choose, toReplies, type Query } from "../router";
import { HEADING_GROUPS, SENTENCE_GROUPS, type HeadingGroup, type HeadingPairs, type SentencePairs } from "../study/facts";
import { ahead, useCase, useStudy } from "../study/load";
import { promptOf, readingOf, toneOf } from "../study/prompt";
import { homeOf, isRead, type Case, type Code, type Share } from "../study/score";
import { answer, Bubble, Does, doing, Mark, Reply, Tag } from "../talk/parts";
import { Bars } from "./Bars";
import { CustomerEvidence, StudyReturn } from "./Studies";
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
  /** Original case positions for each outcome of the two heading versions. */
  groups?: HeadingPairs["groups"];
  paid?: HeadingPairs;
  /** Original set and case position for the comparison with and without the sentence. */
  pairs?: SentencePairs;
}
/** A case in the address, with its model where the parts have their own. */
const idOf = (part: Part, c: Case): string => (part.model ? `${part.model}/${c.id}` : c.id);
const paidFor = (side: Side, q: Query) => q.headingRule === "paid" ? side.paid : undefined;

/** Keep the case index, code offsets and link IDs in the original case order even within a filter. */
export function headingSelection(side: Side, q: Query) {
  const groups = paidFor(side, q)?.groups ?? side.groups!;
  const selected = side.parts[0].cases.findIndex((c) => c.id === q[side.key]);
  const group = HEADING_GROUPS.find((k) => k === q.headingGroup && groups[k].length && (selected < 0 || groups[k].includes(selected))) ?? "all";
  const at = selected >= 0 ? selected : group === "all" ? groups.search[0] ?? side.start[1] : groups[group][0];
  return { group, indices: groups[group], at };
}

export function sentenceSelection(side: Side, q: Query) {
  const groups = side.pairs!;
  const matches = ([p, i]: [number, number]) => side.parts[p].cases[i].id === q.four;
  const selected = groups.all.find(matches);
  const group = SENTENCE_GROUPS.find((k) => k === q.fourGroup && groups[k].length && (!selected || groups[k].some(matches))) ?? "all";
  return { group, positions: groups[group], position: selected ?? (group === "all" ? side.start : groups[group][0]) };
}

const chosen = (side: Side, q: Query): [number, number] => {
  const p = side.parts.findIndex((x) => x.cases.some((c) => idOf(x, c) === q[side.key]));
  return p < 0 ? side.start : [p, side.parts[p].cases.findIndex((c) => idOf(side.parts[p], c) === q[side.key])];
};
const pick = (side: Side, q: Query, p: number, at: number, group?: HeadingGroup): void => {
  const next = { ...q, [side.key]: idOf(side.parts[p], side.parts[p].cases[at]) };
  if (group) {
    next.headingGroup = group === "all" ? undefined : group;
    next.section = undefined;
  } else if (side.pairs) {
    // A grid cell can select a case outside the current filter.
    const { group } = sentenceSelection(side, next);
    next.fourGroup = group === "all" ? undefined : group;
    next.section = q.heading || q.headingGroup || q.headingRule === "paid" ? "sentence" : undefined;
  } else if (p === side.start[0] && at === side.start[1]) next[side.key] = undefined;
  choose({ view: "front", q: next });
};
const Arrow = ({ back }: { back?: boolean }) => <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d={back ? "M7.5 2.5 4 6l3.5 3.5" : "M4.5 2.5 8 6l-3.5 3.5"} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>;

/** Each numerator includes the cases that match under both headings. */
export function headingShares(groups: HeadingPairs["groups"]) {
  const n = groups.all.length - groups.missing.length;
  return [groups.neutral, groups.search].map((only) => ({ k: only.length + groups.both.length, n }));
}

function PairChart({ groups, paid }: { groups: HeadingPairs["groups"]; paid: boolean }) {
  const shares = headingShares(groups);
  const x = paid ? HEADINGS.paidAxis : HEADINGS.studyAxis;
  if (!shares[0].n) return null;
  return <Bars rows={HEADINGS.byHeading.map((name, i) => ({ id: String(i), name }))} cols={[{ id: "all", name: "" }]}
    x={x} y={HEADINGS.axis} cell={(id) => {
      const share = shares[Number(id)];
      return { share, tone: "paid", says: `${x}: ${of(share)}` };
    }} />;
}

/** The replies to the chosen case. They change together, once the new case is there. */
export function Cards({ side, q }: { side: Side; q: Query }) {
  const { data: study } = useStudy();
  const paid = paidFor(side, q), groups = paid?.groups ?? side.groups, selection = groups && headingSelection(side, q);
  const pairs = side.pairs, sentence = pairs && sentenceSelection(side, q), paired = selection || sentence;
  const [p, at] = selection ? [0, selection.at] : sentence?.position ?? chosen(side, q);
  const wanted = side.parts[p].cases[at], { data, id, failed } = useCase(wanted.id), Pick = useNarrow() ? Choice : Seg;
  const all = sentence?.positions ?? (selection ? selection.indices.map((j): [number, number] => [0, j]) :
    side.parts.flatMap((x, i) => (x.model && i !== p ? [] : x.cases.map((_, j): [number, number] => [i, j]))));
  const now = all.findIndex(([i, j]) => i === p && j === at);
  const go = (by: number) => { const [i, j] = all[(now + by + all.length) % all.length]; pick(side, q, i, j, selection?.group); };
  const [nextPart, nextCase] = all[(now + 1) % all.length], next = side.parts[nextPart].cases[nextCase].id;
  useEffect(() => { ahead(next); }, [next]);
  const part = paired ? side.parts[p] : [side.parts[p], ...side.parts.filter((x) => !x.model)].find((x) => x.cases.some((c) => c.id === id)) ?? side.parts[p], model = part.model ?? side.model;
  const i = paired ? at : Math.max(0, part.cases.findIndex((c) => c.id === (id ?? wanted.id))), c = part.cases[i], tag = promptOf(c, part.test, part.labels[0]).tag;
  const loaded = id === c.id ? data : undefined;
  const loading = !!paired && !failed && !loaded;
  const controls = (
    <div className="side__steps" onFocus={(event) => {
      // Choice focuses the current option without scrolling. A case can be far down the list.
      if (paired && event.target.getAttribute("role") === "option") event.target.scrollIntoView({ block: "nearest" });
    }}>
      <button type="button" className="control" disabled={all.length === 1} aria-label={FRONT.before} title={FRONT.before} onClick={() => go(-1)}><Arrow back /></button>
      {paired ? <Choice label={sentence ? SIDE.browse : HEADINGS.case} value={c.id}
        options={all.map(([partIndex, j], pos) => {
          const item = side.parts[partIndex].cases[j];
          return { id: item.id, label: sentence?.group === "all" ? SIDE.case(j + 1, side.parts[partIndex].cases.length, side.parts[partIndex].fresh) : HEADINGS.position(pos + 1, all.length), says: `${item.id} · ${item.name}` };
        })}
        onChange={(chosenId) => {
          const [partIndex, j] = all.find(([u, v]) => side.parts[u].cases[v].id === chosenId)!;
          pick(side, q, partIndex, j, selection?.group);
        }} /> :
        <span>{SIDE.case(i + 1, part.cases.length, part.fresh)}</span>}
      <button type="button" className="control" disabled={all.length === 1} onClick={() => go(1)}>{FRONT.another}<Arrow /></button>
    </div>
  );
  return (
    <section className="side" id={groups ? "heading-pairs" : undefined} data-n={side.names.length} data-heading-pairs={groups ? true : undefined} aria-label={side.heading}>
      <header className="side__head">
        <h3 id={groups ? "heading-pairs-h" : undefined} tabIndex={paired ? -1 : undefined}>{side.heading}</h3>
        {side.parts[0].model && <Pick label={SIDE.model} value={part.model!} options={side.parts.map((x) => ({ id: x.model!, label: `${x.model}: ${x.cases.length}` }))} onChange={(m) => pick(side, q, side.parts.findIndex((x) => x.model === m), 0)} />}
        {!paired && controls}
      </header>
      {pairs && sentence && <>
        <p className="side__note">{SIDE.sentenceNote(pairs)}</p>
        <div className="side__groups">
          <Seg label={SIDE.sentenceGroups} wraps value={sentence.group}
            options={SENTENCE_GROUPS.map((key) => ({ id: key, label: `${SIDE.sentenceNames[key]} (${pairs[key].length})`, off: !pairs[key].length }))}
            onChange={(key) => {
              const [u, v] = pairs[key].find(([x, y]) => x === p && y === at) ?? pairs[key][0];
              pick(side, { ...q, fourGroup: key }, u, v);
            }} />
        </div>
        <div className="side__browse">{controls}</div>
      </>}
      {groups && selection && <>
        <StudyReturn id="heading-pairs" />
        <div className="side__comparison">
          <div>
            {side.paid && <div className="side__rule">
              <Seg label={HEADINGS.rule} wraps value={paid ? "paid" : "study"} options={HEADINGS.rules}
                onChange={(rule) => {
                  const next = rule === "paid" ? side.paid!.groups : side.groups!;
                  pick(side, { ...q, headingRule: rule === "paid" ? rule : undefined }, 0, at, next[selection.group].includes(at) ? selection.group : "all");
                }} />
            </div>}
            <p className="side__note" aria-live="polite">{(paid ? HEADINGS.paidNote : HEADINGS.note)(groups.all.length - groups.missing.length, groups.all.length, groups.search.length, groups.neutral.length)}</p>
            <p className="side__meaning">{paid ? HEADINGS.paidMeaning : HEADINGS.meaning}</p>
          </div>
          <PairChart groups={groups} paid={!!paid} />
        </div>
        <div className="side__groups">
          <Seg label={paid ? HEADINGS.paidGroups : HEADINGS.groups} wraps value={selection.group}
            options={HEADING_GROUPS.map((key) => ({ id: key, label: `${HEADINGS.names[key]} (${groups[key].length})`, off: !groups[key].length }))}
            onChange={(key) => pick(side, q, 0, groups[key].includes(at) ? at : groups[key][0], key)} />
        </div>
        <div className="side__browse">
          {controls}
          {paid && <div className="side__examples">
            {HEADINGS.examples.map(({ id, group, label }) => {
              const index = part.cases.findIndex((x) => x.id === id);
              return groups[group].includes(index) && <button key={id} type="button" className="overview__on" onClick={() => pick(side, q, 0, index, group)}>{label}</button>;
            })}
          </div>}
        </div>
      </>}
      <p className="side__case">{paired && <span className="side__id">{c.id} · </span>}<b>{c.name}</b> {paired && <>· {HEADINGS.input}</>} <Tag tone={toneOf(part.test, part.labels[0])}>{tag}</Tag> <span>{SIDE.request}: “{c.request}”</span></p>
      {pairs?.missing.some(([x, y]) => x === p && y === i) && <p className="side__excluded" role="status">{SIDE.excluded(c.name, part.codes[0][i] === "o", part.codes[1][i] === "o")}</p>}
      {groups?.missing.includes(i) && <p className="side__excluded" role="status">{HEADINGS.excluded(c.name, part.codes[0][i] === "o", part.codes[1][i] === "o")}</p>}
      {failed && !loaded && <p role="status">{REPLIES.failed}</p>}
      {loading && <p role="status">{REPLIES.loading}</p>}
      <div className="side__cards" aria-live="polite" aria-busy={loading}>
        {side.names.map((name, k) => {
          const label = part.labels[k], test = part.tests?.[k] ?? part.test, prompt = promptOf(c, test, label), text = (question: string) => loaded?.[homeOf(test, `${label}/${question}`)]?.[model]?.[`${label}/${question}`]?.reply, it = text(part.question), code = (paid?.codes ?? part.codes)[k][i] as Code;
          return (
            <article key={name} className="side__card" data-tone={prompt.tone}>
              <h4>{name.replace(/^n/, "N")}</h4>
              {prompt.asked ? <Bubble who="study" name={REPLIES.study}>{REPLIES.reading(readingOf(c.name))}</Bubble> : part.question !== "first" && <Bubble who="customer" name={FRONT.customer}>{ASK[part.question]}</Bubble>}
              {it !== undefined && <>
                <Bubble who="assistant" name={prompt.asked ? model : FRONT.assistant(model)}><Reply paidOnly={!!paid} c={c} test={test} label={label} tone={prompt.tone} text={it} read={isRead(test, part.question)} /></Bubble>
                <Does is={sentence && code === "o" ? { code, says: SIDE.missingName(c.name) } : paid && code !== "o" ? { code, says: code === "m" ? HEADINGS.paidYes : HEADINGS.paidNo } : isRead(test, part.question) && code !== "o" ? answer(part.question, code, study, model, c.id, label) : doing(c, test, label, prompt, it, text("first") ?? it)} p={prompt} />
              </>}
              <a href={toReplies({ t: test, l: label, q: !groups && part.question === "first" ? undefined : part.question, m: model, c: c.id })} aria-label={`${paid ? HEADINGS.paidOpen : SIDE.open}, ${name}${groups ? ` ${c.id}` : ""}`}>{paid ? HEADINGS.paidOpen : SIDE.open}</a>
            </article>
          );
        })}
      </div>
      {groups && <CustomerEvidence />}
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
  const [box, { w }] = useSize(), [p, at] = side.pairs ? sentenceSelection(side, q).position : chosen(side, q), squares = w / zoom() >= 860, tone = toneOf(side.parts[0].test, side.parts[0].labels[0]), codes = side.parts.map((part) => part.codes);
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
