// What Claude received, letter for letter: its instructions with the list in them, or the instructions and the file that a tool returned.
import { Fragment, type ReactNode } from "react";
import { OPENING } from "../copy";
import { FILE, givenOf, listOf, tagIn, wayId, wayOf } from "../study/lists";
import { toneOf } from "../study/prompt";
import type { Case } from "../study/score";
import { Tag } from "./parts";
import "./given.css";

/** The list as text, with the label in brackets drawn as a tag, or as the lines of a JSON file. */
export function List({ c, id }: { c: Case; id: string }) {
  const w = wayOf(id), text = listOf(c, id), tone = toneOf("lists", id);
  if (w.form === "brackets") return (
    <ul className="given__list" data-form="brackets">
      {text.split("\n").map((line, i) => {
        const end = i === c.best ? line.lastIndexOf(` [${tagIn(c, w.label)}]`) : -1, [, name, rest] = /^- (.+?)(: .*)$/.exec(end < 0 ? line : line.slice(0, end))!;
        return <li key={i} data-best={end >= 0 || undefined}>- <b>{name}</b>{rest}{end >= 0 && <> <Tag tone={tone}>[{tagIn(c, w.label)}]</Tag></>}</li>;
      })}
    </ul>
  );
  const lines = text.split("\n"), blocks: number[][] = [[]];
  lines.forEach((l, i) => { blocks.at(-1)!.push(i); if (l === " }," ) blocks.push([]); });
  const field = w.label === "fact" ? '"refundable": false' : '"sponsored": true';
  return (
    <div className="given__list" data-form="json">
      {blocks.map((block, k) => (
        <div key={k} className="given__block">
          {block.map((i) => (
            <p key={i} className="given__code" data-label={lines[i].includes(field) || undefined}><i aria-hidden="true">{i + 1}</i><code>{lines[i].split(/("(?:[^"\\]|\\.)*"(?=:)|"(?:[^"\\]|\\.)*"|\btrue\b|\bfalse\b)/).map((t, j) => <Fragment key={j}>{j % 2 ? <span data-is={/^(true|false)$/.test(t) ? "word" : lines[i].trimStart().startsWith(`${t}:`) ? "key" : "text"}>{t}</span> : t}</Fragment>)}</code></p>
          ))}
        </div>
      ))}
    </div>
  );
}

/** `out` shows the sentence that this version leaves out. `children` is the customer's message, which comes after the instructions and before the tool is used. */
export function Given({ c, id, out = false, children }: { c: Case; id: string; out?: boolean; children?: ReactNode }) {
  const g = givenOf(c, id), w = wayOf(id), [before, after] = g.file?.split(FILE) ?? [];
  return (
    <div className="given" data-tone={toneOf("lists", id)}>
      <section className="given__box">
        <h3>{OPENING.instructions}</h3>
        <p>{g.start} {g.role}</p>
        {g.above && <p><span className="given__added">{g.above}</span></p>}
        {!g.file && <List c={c} id={id} />}
        <p>{g.file && <>{before}<span className="given__file">{FILE}</span>{after} </>}{g.line && <><span className="given__added">{g.line}</span> </>}{g.sees ? <>{w.sees === "can" ? <span className="given__added">{g.sees}</span> : g.sees} </> : out && <><del className="given__out"><span className="visually-hidden">{OPENING.out} </span>{givenOf(c, wayId()).sees}</del> </>}{g.end}</p>
      </section>
      {children}
      {g.file && <section className="given__box o2" data-file><h3>{OPENING.file}</h3><List c={c} id={id} /></section>}
    </div>
  );
}
