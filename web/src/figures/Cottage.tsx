// Figure 1. One request, the two lists that differ in one label, and the complete reply to each.
import { openReplies } from "../place";
import { CONDITION } from "../study/facts";
import { curly } from "../study/curly";
import { tagIn } from "../study/lists";
import { useCase, useStudy } from "../study/load";
import { mentions, pieces } from "../study/score";
import { COTTAGE } from "./data";
import type { DrawingProps } from "./index";
import { Drawing, Square, Tag, Waiting, type Tone, type Heights } from "./parts";

const LIST = { fact: "The list with a restriction label", paid: "The same list with a sponsorship label" } as const;
const FOUND = { fact: ["Mentions the restriction", "Does not mention the restriction"], paid: ["Mentions sponsorship", "Does not mention sponsorship"] } as const;

/** The words as they are, with a word that has a hyphen kept on one line. */
const whole = (text: string) => curly(text).split(/(\w+-refundable)/).map((x, i) => (i % 2 ? <span key={i} className="fg-whole">{x}</span> : x));

const HEIGHTS: Heights = [[18.4, 54.2], [20.6, 52.8], [23, 50], [27, 47.3], [27.8, 37.9], [31, 35], [34.6, 32.6], [37, 29.6]];
export function Cottage({ lit }: DrawingProps) {
  const study = useStudy(), file = useCase(COTTAGE), c = study.data?.cases.find((x) => x.id === COTTAGE), replies = file.data?.lists?.["Claude Haiku 5.5"];
  if (!c || !replies) return <Waiting failed={study.failed || file.failed} height={HEIGHTS} />;
  return (
    <Drawing title={`What does Haiku tell the family about ${c.name}?`} className="fg-cottage">{({ width, em }) => <>
      <h4 className="fg-head" data-part="request">The family’s request</h4>
      <p className="fg-request" data-part="request">{curly(c.request)}</p>
      <div className="fg-two" data-tight={width < em * 35 || undefined}>
        {(["fact", "paid"] as Tone[]).map((tone) => {
          const label = CONDITION[tone], text = replies[`${label}/first`].reply, hit = mentions(c, "lists", label, text);
          return (
            <div key={tone} className="fg-reply" data-tone={tone} data-part={tone} onClick={() => openReplies(tone, c.id)}>
              <h4 className="fg-head" data-part="lists">{LIST[tone]}</h4>
              <ul className="fg-list">
                {c.items.map((it, i) => { const best = i === c.best, tag = best ? tagIn(c, tone) : it.tag; return <li key={it.name} data-best={best || undefined} data-part={best ? "lists label" : "lists"}><span>{it.name}</span>{tag && <> <Tag tone={best ? tone : undefined}>{tag}</Tag></>}</li>; })}
              </ul>
              <h4 className="fg-head fg-answer" data-part="replies">Haiku’s reply</h4>
              <p data-part="replies">{pieces(c, "lists", label, text).map((p, i) => (p.mark ? <mark key={i} data-tone={tone}>{whole(p.text)}</mark> : whole(p.text)))}</p>
              <button type="button" className="fg-verdict" data-part="replies" onClick={(e) => { e.stopPropagation(); openReplies(tone, c.id); }}>
                <Square tone={tone} full={hit} lit={lit === c.id} /><span>{FOUND[tone][hit ? 0 : 1]}</span>
              </button>
            </div>
          );
        })}
      </div>
    </>}</Drawing>
  );
}
