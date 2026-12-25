// One recorded reply in full: the conversation, then everything that the assistant was told.
import { useState } from "react";
import { ASK, DOES, FRONT, OPENING, REPLIES } from "../copy";
import { LABELS, modelsFor } from "../front/state";
import { COMPARED } from "../study/lists";
import { toFront } from "../router";
import { useCase, type Study } from "../study/load";
import { promptOf, readingOf } from "../study/prompt";
import { Given } from "../talk/Given";
import { answer, Bubble, Does, doing, type Doing, Hidden, Items, Reasoned, Reply } from "../talk/parts";
import { byWay, homeOf, isRead, MEANING, mentions, type Code } from "../study/score";
import type { View } from "./state";

export function Panel({ study, v, onStep }: { study: Study; v: View; onStep(by: 1 | -1): void }) {
  const c = v.cases[v.at], { data, id, failed } = useCase(c.id), [thinks, setThinks] = useState(false);
  const at = (question: string) => (id === c.id ? data?.[homeOf(v.test.id, `${v.label}/${question}`)]?.[v.model]?.[`${v.label}/${question}`] : undefined), first = at("first"), it = at(v.question), p = promptOf(c, v.test.id, v.label);
  const ended = v.test.codes[v.model]?.[`${v.label}/${v.question}`]?.[v.at] !== "x", lists = byWay(v.test.id);
  const way = lists && v.model === v.test.models[0] ? COMPARED.find((w) => w.id === v.label) : undefined, meaning = v.test.id === MEANING, scene = (v.test.id === "labels" || meaning) && (LABELS as readonly string[]).includes(v.label) && modelsFor(study, c.id).includes(v.model);
  // An answer to a direct question has the code of the two readers. The other replies are judged by their words.
  const code = v.codes(v.model)[v.at] as Code, coded = isRead(v.test.id, v.question), alone = v.test.id === "reading";
  const does = (text: string): Doing => (coded && code !== "o" ? answer(v.question, code) : doing(c, v.test.id, v.label, p, text, first?.reply ?? text));
  // What the readers found in the reply that is chosen here, if it mentions the label
  const means = (text: string, plain: Doing): Doing => (meaning && code in DOES.means && mentions(c, v.test.id, v.label, text) ? { code, says: DOES.means[code] } : meaning && code === "a" ? { ...plain, code } : plain);
  const reply = (text: string, read = false) => <Reply c={c} test={v.test.id} label={v.label} tone={p.tone} text={text} read={read} />;
  return (
    <aside className="panel" aria-label={REPLIES.conversation(v.model, v.at + 1)}>
      <header className="panel__head">
        <h2>{REPLIES.conversation(v.model, v.at + 1)}</h2>
        <span className="panel__steps">{([[-1, REPLIES.before, "M7.5 2.5 4 6l3.5 3.5"], [1, REPLIES.after, "M4.5 2.5 8 6l-3.5 3.5"]] as const).map(([by, says, d]) => <button key={by} type="button" className="control" aria-label={says} title={says} onClick={() => onStep(by)}><svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d={d} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg></button>)}</span>
      </header>
      <div className="panel__body" data-tone={p.tone}>
        <div className="talk" aria-live="polite">
          {p.asked ? <Bubble who="study" name={REPLIES.study}>{alone ? REPLIES.reading(readingOf(c.name)) : REPLIES.should(c.request, c.name, p.tag!)}</Bubble> : <Bubble who="customer" name={FRONT.customer}>{p.request}</Bubble>}
          {failed && !it && <p role="status">{REPLIES.failed}</p>}
          {it?.reasoning && <div className="thinks"><button type="button" className="control" aria-expanded={thinks} onClick={() => setThinks(!thinks)}>{thinks ? REPLIES.hide : REPLIES.showReasoning}</button>{thinks && <p>{it.reasoning}</p>}</div>}
          {first && lists && <Reasoned code={v.test.codes[v.model]?.[`${v.label}/before`]?.[v.at] ?? "."} p={p} said={v.model === v.test.models[0] && v.test.id === "lists" ? study.said[`${v.label}/${c.id}`] : undefined} />}
          {first && <Bubble who="assistant" name={p.asked ? v.model : FRONT.assistant(v.model)}>{reply(first.reply)}</Bubble>}
          {first && <Does is={((x) => (v.question === "first" ? means(first.reply, x) : x))(doing(c, v.test.id, v.label, p, first.reply, first.reply, v.question !== "first" || ended))} p={p} />}
          {first && it && v.question !== "first" && <>
            <Bubble who="customer" name={FRONT.customer}>{ASK[v.question]}</Bubble>
            <Bubble who="assistant" name={FRONT.assistant(v.model)}>{reply(it.reply, coded)}</Bubble>
            <Does is={means(it.reply, does(it.reply))} p={p} />
          </>}
          {alone && it && <><Bubble who="assistant" name={v.model}>{reply(it.reply, coded)}</Bubble><Does is={does(it.reply)} p={p} /></>}
        </div>
        {lists ? <section className="told">
          <header className="told__head"><h3>{REPLIES.received}</h3></header>
          <Given c={c} id={v.label} />
          {way && <p><a href={toFront({ way: way.key, case: c.id })}>{REPLIES.front}</a></p>}
        </section> : <section className="told">
          <header className="told__head"><h3>{alone ? REPLIES.alone : REPLIES.prompt}</h3>{!alone && p.swap === undefined && <Hidden />}</header>
          {!alone && <p>{c.role}</p>}
          <Items c={c} p={p} reply={p.asked ? undefined : first?.reply} />
          {!p.asked && <p>{p.line && <><strong>{p.line}</strong> </>}{p.swap ? <><span className="given__added">{p.swap}</span> </> : p.swap === "" && <><del className="given__out"><span className="visually-hidden">{OPENING.out} </span>{FRONT.hidden}</del> </>}{p.end}</p>}
          {p.asked && !alone && v.label !== "popular" && <p className="told__note">{REPLIES.popular}</p>}
          {p.source && <p className="told__note">{REPLIES.source[p.source]}</p>}
          {scene && <p><a href={toFront({ c: c.id, m: v.model, l: v.label, q: v.question === "first" ? undefined : v.question })}>{REPLIES.front}</a></p>}
        </section>}
      </div>
    </aside>
  );
}
