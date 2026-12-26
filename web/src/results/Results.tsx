// The results in steps: a heading, what was done, one chart, and what follows from it. Then the ways on from the page.
import { useMemo } from "react";
import { Fig } from "../chart";
import { ADDRESS, END, QUOTES, labelName } from "../copy";
import { tagIn, wayOf } from "../study/lists";
import { toneOf } from "../study/prompt";
import { Tag } from "../talk/parts";
import { pdf } from "../links";
import { toFront, toReplies, type Query } from "../router";
import { COMPARED } from "../study/lists";
import type { Study } from "../study/load";
import { homeOf } from "../study/score";
import { Bars } from "./Bars";
import { Cards, Example, Versions } from "./Side";
import { StudyReturn } from "./Studies";
import type { Step } from "./steps";
import "./results.css";

/** Recorded sentences, each with its label and a link to its case on the first screen. */
const Says = ({ study, all, over }: { study: Study; all: string[]; over?: string }) => (
  <div className="says">
    {over && <p>{over}</p>}
    <h3>{QUOTES.heading}</h3>
    <ul>
      {all.map((k) => {
        const at = k.lastIndexOf("/"), way = k.slice(0, at), i = study.cases.findIndex((c) => c.id === k.slice(at + 1)), c = study.cases[i], key = COMPARED.find((w) => w.id === way)?.key;
        return <li key={k}><q>{study.said[k]}</q><span><Tag tone={toneOf("lists", way)}>{tagIn(c, wayOf(way).label)}</Tag><a href={key ? toFront({ way: key === COMPARED[0].key ? undefined : key, case: c.id }) : toReplies({ t: "lists", l: way, c: c.id })} aria-label={`${QUOTES.open(i + 1)}, ${labelName("lists", way)}`}>{QUOTES.open(i + 1)}</a></span></li>;
      })}
    </ul>
  </div>
);

export const Steps = ({ study, steps, q }: { study: Study; steps: Step[]; q: Query }) => steps.map((s) => (
  <section key={s.id} className="step" id={s.id} data-wide={s.rows.length > 14 || !!s.side?.shares || undefined} data-beside={!!s.shown || undefined} aria-labelledby={`${s.id}-h`}>
    <div className="step__words"><h3 id={`${s.id}-h`} tabIndex={-1}>{s.copy.heading}</h3><p>{s.copy.text}</p><StudyReturn id={s.id} /></div>
    <div className="step__chart">
      <Fig level={3} title={s.copy.chart} explain={s.copy.explain} controls={s.key && <p className="step__key">{s.key.map(([name, look]) => <span key={name}><i data-look={look} />{name.replace(/^./, (x) => x.toUpperCase())}</span>)}</p>}>
        {s.side?.shares ? <Versions side={s.side} q={q} x={s.x} /> : <Bars rows={s.rows} cols={s.cols} cell={s.cell} x={s.x} y={s.y} inside={s.inside} />}
      </Fig>
    </div>
    {s.shown && <div className="step__shown"><Example shown={s.shown} /></div>}
    <div className="step__last">{s.copy.last.split("\n\n").map((x) => <p key={x}>{x}</p>)}</div>
    {s.side && <Cards side={s.side} q={q} />}
    {!!s.says?.length && <Says study={study} all={s.says} over={s.over} />}
  </section>
));

export function Ways({ study }: { study: Study }) {
  const all = useMemo(() => study.tests.reduce((s, t) => s + Object.values(t.codes).reduce((a, m) => a + Object.entries(m).filter(([k]) => !k.endsWith("/before") && homeOf(t.id, k) === t.id).reduce((b, [, line]) => b + line.replaceAll(".", "").length, 0), 0), 0), [study]);
  return (
    <nav className="ways" aria-labelledby="ways-h">
      <h2 id="ways-h">{END.heading}</h2>
      <ul>
        {([[END.paper.name, END.paper.says, pdf(study, "paper")], [END.supplement.name, END.supplement.says, pdf(study, "supplement")], [END.replies.name, END.replies.says(all), toReplies()], [END.repo.name, END.repo.says, ADDRESS.repo]] as const).map(([name, says, to]) => (
          <li key={name}><a href={to}><b>{name}<svg viewBox="0 0 12 12" width="14" height="14" aria-hidden="true"><path d="M2 6h7.5M6.5 3l3 3-3 3" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" /></svg></b><span>{says}</span></a></li>
        ))}
      </ul>
    </nav>
  );
}
