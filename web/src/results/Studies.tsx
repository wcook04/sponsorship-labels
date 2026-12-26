// What earlier studies measured, with a short account and full reference for each study. The paper cites the same works.
import { useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import { STUDIES } from "../copy";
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

function compare(id: string) {
  const heading = document.getElementById(`${id}-h`);
  if (!heading) return;
  const further = heading.closest("details");
  if (further) further.open = true;
  remember(id);
  focusResult(heading);
}

const related = STUDIES.groups.flatMap((g) => g.all).filter((x) => x.local);
export function StudyReturn({ id }: { id: string }) {
  const active = useSyncExternalStore(subscribe, current, () => undefined);
  if (active !== id) return null;
  const work = related.find((x) => x.local?.id === id);
  if (!work) return null;
  function back() {
    remember();
    const origin = document.getElementById(`study-${id}`);
    if (origin) focusResult(origin, { behavior: "instant", block: "center" });
  }
  return <button type="button" data-choice className="step__return" aria-controls={`study-${id}`} onClick={back}>{STUDIES.back(work.who)}</button>;
}

export function Studies({ steps }: { steps: Step[] }) {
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
                  {local && steps.some((s) => local.id === "heading-pairs" ? !!s.side?.groups : s.id === local.id) && (
                    <p className="studies__note">
                      {local.scope}
                      <button type="button" data-choice className="studies__jump" id={`study-${local.id}`} aria-controls={local.id} onClick={() => compare(local.id)}>{local.label}</button>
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
