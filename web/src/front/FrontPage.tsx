import { useEffect, useMemo, useState } from "react";
import { FRONT, FURTHER, TITLE } from "../copy";
import { Opening } from "../opening/Opening";
import { read } from "../opening/state";
import { Overview, PartOf } from "../results/Overview";
import { Steps, Ways } from "../results/Results";
import { Studies } from "../results/Studies";
import { claudeSteps, stepsOf } from "../results/steps";
import type { Query } from "../router";
import { testOf, type Study } from "../study/load";
import { arrived } from "../way/way";
import { Scene } from "./Scene";
import "./front.css";

/** The page is as long after a visit to the replies as it was before, so that the way back ends at the same place. */
const OPEN = "further";

export function FrontPage({ study, q }: { study: Study; q: Query }) {
  const claude = useMemo(() => claudeSteps(study), [study]), steps = useMemo(() => stepsOf(study), [study]), open = testOf(study, "labels")?.models.filter((m) => !study.claude.includes(m)) ?? [];
  const [further, setFurther] = useState(() => sessionStorage.getItem(OPEN) === "1"), all = [...claude, ...steps], some = (...ids: string[]) => <Steps study={study} steps={ids.flatMap((id) => all.filter((s) => s.id === id))} q={q} />;
  const rest = steps.filter((s) => s.id !== "paid" && s.id !== "asked");
  // Scroll to the requested pair or conversation once the charts above it have their height.
  useEffect(() => {
    const heading = q.heading || q.headingGroup || q.headingRule === "paid";
    const sentence = q.four || q.fourGroup;
    const target = q.section === "opening" ? null : q.section === "conversations" ? "#conversations" :
      sentence && (!heading || q.section === "sentence") ? "#sentence .side" :
      heading ? "#routes .side[data-heading-pairs]" : q.c || q.m || q.l || q.q ? "#conversations" : null;
    // Record the first visit even at #/. A later Back to a chosen pair must restore the reader's position.
    if (!arrived() || !target) return;
    document.querySelector<HTMLElement>(`${target} .side__head h3`)?.focus({ preventScroll: true });
    const go = () => document.querySelector(target)?.scrollIntoView({ behavior: "instant" });
    go();
    let frames = 0, next = requestAnimationFrame(function again() { go(); if (++frames < 12) next = requestAnimationFrame(again); });
    const stop = () => cancelAnimationFrame(next);
    const inputs = ["wheel", "keydown", "pointerdown"];
    for (const kind of inputs) addEventListener(kind, stop, { once: true, passive: true });
    return () => { stop(); for (const kind of inputs) removeEventListener(kind, stop); };
  }, []);
  return (
    <div className="front">
      <header className="front__top"><h1>{TITLE}</h1><p>{FRONT.lede(study)}</p></header>
      {read(study, q) && <Opening study={study} q={q} />}
      <Overview study={study} />
      <PartOf part="labels" number={1}>{some("labels", "models")}</PartOf>
      <PartOf part="reasoning" number={2}>{some("reasoning")}</PartOf>
      <PartOf part="changes" number={3}>{some("sentence", "routes", "request")}</PartOf>
      <PartOf part="asks" number={4}>
        {open.length > 0 && (
          <section className="front__part" id="conversations" aria-labelledby="conversations-h">
            <h3 id="conversations-h">{FRONT.open.heading}</h3>
            <p>{FRONT.open.text(open.length)}</p>
            <Scene study={study} q={q} />
          </section>
        )}
        {some("paid", "asked")}
      </PartOf>
      {rest.length > 0 && (
        <details className="further" open={further} onToggle={(e) => { const now = e.currentTarget.open; setFurther(now); sessionStorage.setItem(OPEN, now ? "1" : "0"); }}>
          <summary><h2>{FURTHER.heading}</h2><p>{FURTHER.text}</p></summary>
          <Steps study={study} steps={rest} q={q} />
        </details>
      )}
      <Studies steps={all} />
      <Ways study={study} />
    </div>
  );
}
