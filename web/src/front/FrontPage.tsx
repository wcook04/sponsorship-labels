import { useEffect, useMemo } from "react";
import { FRONT, TITLE } from "../copy";
import { Opening } from "../opening/Opening";
import { read } from "../opening/state";
import { Steps, Ways } from "../results/Results";
import { claudeSteps, stepsOf } from "../results/steps";
import type { Query } from "../router";
import { testOf, type Study } from "../study/load";
import { arrived } from "../way/way";
import { Scene } from "./Scene";
import "./front.css";

export function FrontPage({ study, q }: { study: Study; q: Query }) {
  const claude = useMemo(() => claudeSteps(study), [study]), steps = useMemo(() => stepsOf(study), [study]), open = testOf(study, "labels")?.models.filter((m) => !study.claude.includes(m)) ?? [];
  // A link to one conversation with an open-weight model goes to that part of the page, once the charts above it have their height.
  useEffect(() => {
    if (!(q.c || q.m || q.l || q.q) || !arrived()) return;
    const go = () => document.getElementById("conversations")?.scrollIntoView({ behavior: "instant" });
    go();
    let frames = 0, next = requestAnimationFrame(function again() { go(); if (++frames < 12) next = requestAnimationFrame(again); });
    const stop = () => cancelAnimationFrame(next);
    addEventListener("wheel", stop, { once: true, passive: true });
    return () => { stop(); removeEventListener("wheel", stop); };
  }, []);
  return (
    <div className="front">
      <header className="front__top"><h1>{TITLE}</h1><p>{FRONT.lede}</p></header>
      {read(study, q) && <Opening study={study} q={q} />}
      <Steps study={study} steps={claude} q={q} />
      {open.length > 0 && (
        <section className="front__part" id="conversations" aria-labelledby="conversations-h">
          <h2 id="conversations-h">{FRONT.open.heading}</h2>
          <p>{FRONT.open.text(open.length)}</p>
          <Scene study={study} q={q} />
        </section>
      )}
      <Steps study={study} steps={steps} q={q} />
      <Ways study={study} />
    </div>
  );
}
