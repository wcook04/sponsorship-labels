import { memo } from "react";
import { FIGURES, DRAWINGS } from "../figures";
import { toneOf } from "../evidence/sets";
import type { Note, Passage } from "../types";
import { curly } from "../study/curly";
import { marked } from "./mark";

/** Drawn again only when its words change, so that what is lit in it stays lit. */
export const Html = memo(function Html({ as: As = "div", html, ...rest }: { as?: "div" | "p" | "figcaption"; html: string; className?: string; id?: string; tabIndex?: number; "data-before"?: string }) {
  return <As {...rest} dangerouslySetInnerHTML={{ __html: html }} />;
});

export function NoteBody({ note: n }: { note: Note }) {
  const Drawing = n.drawing ? DRAWINGS[n.drawing] : undefined;
  return (
    <div className="nt__in">
      <h3 className="nt__head" dangerouslySetInnerHTML={{ __html: n.head }} />
      <div className="nt__body">
        {n.html && <Html as="p" html={n.html} />}
        {n.sums && <ul className="nt__sums">{n.sums.map((x) => <li key={x}>{x}</li>)}</ul>}
        {Drawing && <div className="nt__drawing"><Drawing /></div>}
        {n.quote && <blockquote className="nt__quote"><p>“{curly(n.quote.text)}”</p><footer>{n.quote.by}</footer></blockquote>}
        {(n.opens || n.source) && (
          <p className="nt__links">
            {n.opens && <a className="count" data-set={n.opens.set} data-case={n.opens.id} data-tone={toneOf(n.opens.set)} href={`#/${n.at}?r=${n.opens.set}${n.opens.id ? `&case=${n.opens.id}` : ""}`}>{n.opens.words}</a>}
            {n.source && <a className="cite" href={n.source.to} target={/^https?:/.test(n.source.to) ? "_blank" : undefined} rel="noopener">{n.source.words}</a>}
          </p>
        )}
      </div>
    </div>
  );
}

export function Figure({ figure: f, notes, press, lit }: { figure: Passage; notes: Note[]; press: boolean; lit?: string }) {
  const Drawing = FIGURES[f.n!];
  return (
    <figure className="fig" id={`p-${f.id}`} data-n={f.n} tabIndex={-1}>
      {Drawing && <Drawing lit={lit} />}
      <Html as="figcaption" className="fig__caption" html={marked(f.html, notes, press)} />
    </figure>
  );
}
