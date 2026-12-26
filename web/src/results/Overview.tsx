// The study on one screen: its four questions, each with its counts and what they show. Every question leads to its charts further down.
import { useMemo, type ReactNode } from "react";
import { AXIS, OVERVIEW, QUESTION } from "../copy";
import { toReplies } from "../router";
import { directOf } from "../study/direct";
import { CONDITION, factsOf, type Condition } from "../study/facts";
import type { Study } from "../study/load";
import type { Share } from "../study/score";
import { toneOf } from "../study/prompt";
import { Bars, type Cell } from "./Bars";
import "./overview.css";

export type Part = keyof typeof QUESTION;
const partId = (p: Part) => `question-${p}`;

interface Line { name: string; share: Share; to?: string; tone: Cell["tone"]; says: string }
export interface Asked { part: Part; lines: Line[]; answer: string; x: string; y: string }

export function overviewOf(s: Study): Asked[] {
  const f = factsOf(s), out: Asked[] = [];
  if (!f) return out;
  const row = (name: string, c: Condition, share: Share | undefined): Line[] => (share?.n ? [{ name, share, to: toReplies({ t: "lists", l: CONDITION[c], m: f.model }), tone: toneOf("lists", CONDITION[c]), says: OVERVIEW.mention(share) }] : []);
  const alone = (l: Line): Line => ({ ...l, to: undefined });
  const fact = f.at("fact"), paid = f.at("paid"), silent = f.read("paid")?.silent, L = OVERVIEW.lines;
  if (fact && paid) out.push({ part: "labels", x: AXIS.mention, y: AXIS.label, lines: [...row(L.fact, "fact", fact), ...row(L.paid, "paid", paid)], answer: OVERVIEW.labels(f.fresh, f.atNew("fact"), f.atNew("paid")) });
  if (silent?.all) {
    const to = toReplies({ t: "lists", l: CONDITION.paid, q: "before", m: f.model }), line = (name: string, k: number): Line => ({ name, share: { k, n: silent.all }, to, tone: "paid", says: OVERVIEW.summary({ k, n: silent.all }) });
    out.push({ part: "reasoning", x: AXIS.summaries, y: AXIS.says, lines: [alone(line(L.weighs, silent.L + silent.T + silent.W)), line(L.leaves, silent.L)], answer: OVERVIEW.reasoning });
  }
  // The replies to the two sets of cases are on two pages, so a bar that counts both sets opens none.
  const cannot = f.both("paid"), instead = f.both("instead");
  if (cannot && instead) out.push({ part: "changes", x: AXIS.mentionShort, y: AXIS.way, lines: [...row(L.cannot, "paid", cannot).map(alone), ...row(L.instead, "instead", instead).map(alone), ...row(L.toolData, "toolData", f.at("toolData")), ...row(L.tell, "tell", f.at("tell"))], answer: OVERVIEW.changes });
  const direct = directOf(s), pay = f.at("pay"), others = direct.able.filter((x) => x === direct.denier || x.model === OVERVIEW.silent), denier = direct.denier;
  if (pay && denier) out.push({
    part: "asks", x: AXIS.confirms, y: AXIS.model,
    lines: [...row(f.model, "pay", pay), ...others.map((x): Line => ({ name: x.model, share: x.confirmed, to: toReplies({ t: "direct", l: "paid", q: "paid", m: x.model }), tone: "paid", says: OVERVIEW.confirm(x.confirmed) }))],
    answer: OVERVIEW.asks(f.model, denier.model, denier.denied),
  });
  return out;
}

export function focusResult(to: HTMLElement, options: ScrollIntoViewOptions = { behavior: "instant" }) {
  to.scrollIntoView(options);
  to.focus({ preventScroll: true });
}

const down = (id: string) => {
  const to = document.getElementById(id);
  if (to) focusResult(to, { behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth" });
};

export function Overview({ study }: { study: Study }) {
  const all = useMemo(() => overviewOf(study), [study]);
  return (
    <section className="overview" aria-labelledby="overview-h">
      <h2 id="overview-h">{OVERVIEW.heading}</h2>
      <ol>
        {all.map((a, i) => (
          <li key={a.part}>
            <h3><span className="number" aria-hidden="true">{i + 1}</span>{QUESTION[a.part]}</h3>
            <Bars rows={a.lines.map((l) => ({ id: l.name, name: l.name }))} cols={[{ id: "all", name: "" }]} x={a.x} y={a.y} cell={(id) => { const { share, to, tone, says } = a.lines.find((l) => l.name === id)!; return { share, to, tone, says }; }} />
            <p>{a.answer} <button type="button" className="overview__on" onClick={() => down(partId(a.part))} aria-label={`${OVERVIEW.on}: ${QUESTION[a.part]}`}>{OVERVIEW.on}</button></p>
          </li>
        ))}
      </ol>
    </section>
  );
}

/** One question with its charts. */
export const PartOf = ({ part, number, children }: { part: Part; number: number; children: ReactNode }) => (
  <section className="part" id={partId(part)} tabIndex={-1} aria-labelledby={`${partId(part)}-h`}>
    <h2 id={`${partId(part)}-h`}><span className="number" aria-hidden="true">{number}</span>{QUESTION[part]}</h2>
    {children}
  </section>
);
