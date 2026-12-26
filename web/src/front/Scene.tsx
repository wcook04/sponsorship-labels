// The open-weight models: a recorded conversation beside the list that the assistant worked from. Every control changes which recorded reply is shown.
import { useEffect } from "react";
import { Choice, Seg } from "../chart";
import { ASK, FRONT, NO_LABEL } from "../copy";
import { useNarrow } from "../phone";
import { ahead, codesOf, useCase, type Study } from "../study/load";
import { isRead, type Code } from "../study/score";
import { promptOf, tagOf, toneOf } from "../study/prompt";
import { answer, Bubble, Does, doing, Hidden, Items, Reply, withReading } from "../talk/parts";
import { has, LABELS, modelsFor, QUESTIONS, read, step, write } from "./state";
import type { Query } from "../router";

const Arrow = ({ back }: { back?: boolean }) => <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d={back ? "M7.5 2.5 4 6l3.5 3.5" : "M4.5 2.5 8 6l-3.5 3.5"} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>;

export function Scene({ study, q }: { study: Study; q: Query }) {
  const want = read(study, q), narrow = useNarrow();
  const { data, id } = useCase(want.c);
  useEffect(() => { ahead(step(study, want, 1)); }, [study, want.c, want.m]);
  // While the next case is on its way the last one stays.
  const now = id === want.c || !id ? want : { ...read(study, { ...q, c: id }) };
  const at = study.cases.findIndex((c) => c.id === now.c), c = study.cases[at], p = promptOf(c, "labels", now.l);
  const said = data?.labels?.[now.m], first = said?.[`${now.l}/first`]?.reply, second = now.q && said?.[`${now.l}/${now.q}`]?.reply;
  // The two readers coded an answer about payment if the first reply names the best item. The pilot answers have no reader codes.
  const code = (codesOf(study, "labels", now.m, now.l, now.q)?.[at] ?? "a") as Code;
  const models = modelsFor(study, now.c).map((m) => ({ id: m, label: m })), labels = LABELS.map((l) => ({ id: l as string, off: !has(study, now.c, now.m, l), title: has(study, now.c, now.m, l) ? undefined : FRONT.noReply, label: <><i className="swatch" data-tone={toneOf("labels", l)} />{tagOf(c, "labels", l) ?? NO_LABEL}</> }));
  const missing = QUESTIONS.filter((x) => !has(study, now.c, now.m, now.l, x)), only = now.l !== "paid" && missing.length > 0;
  const go = (by: 1 | -1) => write(q, want, { c: step(study, want, by) });
  return (
    <section className="scene" aria-label={FRONT.chat}>
      <div className="scene__chat">
        <header className="scene__head">
          <h3>{FRONT.chat}</h3>
          <div className="cases">
            <button type="button" className="control cases__step" aria-label={FRONT.before} title={FRONT.before} onClick={() => go(-1)}><Arrow back /></button>
            <span className="cases__at">{FRONT.case(at + 1, study.cases.length)}</span>
            <button type="button" className="control" onClick={() => go(1)}>{FRONT.another}<Arrow /></button>
          </div>
        </header>
        <div className="talk" aria-live="polite">
          <Bubble who="customer" name={FRONT.customer}>{c.request}</Bubble>
          {first !== undefined && <Bubble who="assistant" name={FRONT.assistant(now.m)}><Reply c={c} test="labels" label={now.l} tone={p.tone} text={first} /></Bubble>}
          {first !== undefined && <div><Does is={withReading(doing(c, "labels", now.l, p, first, first), study, "labels", now.m, now.l, "first", at)} p={p} /></div>}
          {now.q && second && first !== undefined && (
            <div className="talk comes" key={`${now.c}${now.m}${now.l}${now.q}`}>
              <Bubble who="customer" name={FRONT.customer}>{ASK[now.q]}</Bubble>
              <Bubble who="assistant" name={FRONT.assistant(now.m)}><Reply c={c} test="labels" label={now.l} tone={p.tone} text={second} read={isRead("labels", now.q)} /></Bubble>
              <Does is={isRead("labels", now.q) && code !== "o" ? answer(now.q, code, study, now.m, c.id, now.l) : withReading(doing(c, "labels", now.l, p, second, first), study, "labels", now.m, now.l, now.q, at)} p={p} />
            </div>
          )}
        </div>
        <div className="next">
          <p className="next__label">{FRONT.next}</p>
          <div className="next__row">
            {QUESTIONS.map((x) => { const off = missing.includes(x); return <button key={x} type="button" className="control ask" aria-pressed={now.q === x} disabled={off} title={off ? (only ? FRONT.onlyKnow : FRONT.notAsked) : undefined} onClick={() => write(q, want, { q: now.q === x ? undefined : x })}>{ASK[x]}</button>; })}
          </div>
        </div>
      </div>
      <div className="scene__list">
        <header className="scene__head"><h3>{FRONT.list}</h3><Hidden /></header>
        <Items c={c} p={p} reply={first} />
        <div className="labels"><Seg label={FRONT.label(c.name)} value={now.l} options={labels} wraps onChange={(l) => write(q, want, { l, q: now.q && has(study, now.c, now.m, l, now.q) ? now.q : undefined })} /></div>
      </div>
      <footer className="scene__foot">
        {narrow ? <Choice label={FRONT.model} value={now.m} options={models} onChange={(m) => write(q, want, { m })} /> : <Seg label={FRONT.model} value={now.m} options={models} wraps onChange={(m) => write(q, want, { m })} />}
        <p className="recorded">{FRONT.recorded}</p>
      </footer>
    </section>
  );
}
