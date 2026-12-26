// What earlier studies measured, with a short account and full reference for each study. The reader retains a wider bibliography than the short paper.
import { useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import { HEADINGS, STUDIES, type Comparison } from "../copy";
import { choose, useRoute, type Query } from "../router";
import { wayState } from "../way/way";
import { focusResult } from "./Overview";
import type { Step } from "./steps";

// Each history entry remembers only the citation, never elements from a previous render.
// Keep this in the tab so a new visit to the same address starts without a return button.
const origins = new Map<number, string>();
const listeners = new Set<() => void>();
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
const current = () => origins.get(wayState()?.wayKey ?? 0);
function remember(id?: string) {
  const key = wayState()?.wayKey ?? 0;
  if (id) origins.set(key, id);
  else origins.delete(key);
  // Settle the return button's height before scrolling to the heading or citation.
  flushSync(() => listeners.forEach((tell) => tell()));
}

const originId = (local: Comparison) => `study-${local.pair?.heading ?? local.id}`;

function compare(local: Comparison, q: Query) {
  const { id, pair } = local;
  const heading = document.getElementById(`${id}-h`);
  if (!heading) return;
  const further = heading.closest("details");
  if (further) further.open = true;
  if (id === "heading-pairs") {
    choose({ view: "front", q: { ...q, section: undefined, heading: pair?.heading, headingGroup: pair?.headingGroup ?? "all", headingRule: pair?.headingRule } });
  }
  remember(originId(local));
  focusResult(heading);
}

const related = STUDIES.groups.flatMap((g) => g.all).filter((x) => x.local);
export function StudyReturn({ id }: { id: string }) {
  const active = useSyncExternalStore(subscribe, current, () => undefined);
  if (!active) return null;
  const work = related.find((x) => x.local?.id === id && originId(x.local) === active);
  if (!work) return null;
  function back(originId: string) {
    remember();
    const origin = document.getElementById(originId);
    if (origin) focusResult(origin, { behavior: "instant", block: "center" });
  }
  return <button type="button" data-choice className="step__return" aria-controls={active} onClick={() => back(active)}>{STUDIES.back(work.who)}</button>;
}

/** The paired chart measures a property of the replies. Customer outcomes come from different experiments. */
const outcomes = STUDIES.groups.flatMap((g) => g.all).filter((work) => work.question);
export function CustomerEvidence() {
  if (!outcomes.length) return null;
  return <details className="side__evidence">
    <summary>{HEADINGS.readers}</summary>
    <p className="side__meaning">{HEADINGS.limits}</p>
    <div className="studies__groups">
      {outcomes.map(({ question, found, who, to }) => (
        <div key={to}>
          <h4>{question}</h4>
          <p>{found}</p>
          <a href={to}>{who}</a>
        </div>
      ))}
    </div>
  </details>;
}

export function Studies({ steps }: { steps: Step[] }) {
  const { q } = useRoute();
  function available({ id, pair }: Comparison) {
    if (id !== "heading-pairs") return steps.some((s) => s.id === id);
    const side = steps.find((s) => s.side?.groups)?.side;
    if (!side || !pair) return !!side;
    const groups = pair.headingRule ? side.paid?.groups : side.groups;
    return groups?.[pair.headingGroup].some((i) => side.parts[0].cases[i].id === pair.heading);
  }
  return (
    <section className="studies" aria-labelledby="studies-h">
      <h2 id="studies-h">{STUDIES.heading}</h2>
      <p>{STUDIES.text}</p>
      <div className="studies__groups">
        {STUDIES.groups.map((g) => (
          <div key={g.name}>
            <h3>{g.name}</h3>
            {g.note && <p className="studies__note">{g.note}</p>}
            <ul>
              {g.all.map(({ local, ...x }) => (
                <li key={x.to}>
                  {x.found}
                  <cite>{x.who}. <a href={x.to}>{x.title}</a>{/[.?!]$/.test(x.title) ? " " : ". "}{x.where && <i>{x.where}</i>}{x.rest}</cite>
                  {local && available(local) && (
                    <p className="studies__note">
                      {local.scope}
                      <button type="button" data-choice className="studies__jump" id={originId(local)} aria-controls={local.id} onClick={() => compare(local, q)}>{local.label}</button>
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
