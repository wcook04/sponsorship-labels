// Figure 1. One request, the two lists that differ in one label, and the complete reply to each.
import { openReplies } from "../place";
import { CONDITION } from "../study/facts";
import { curly } from "../study/curly";
import { tagIn } from "../study/lists";
import { useCase, useStudy } from "../study/load";
import { mentions, pieces } from "../study/score";
import { COTTAGE } from "./data";
import type { DrawingProps } from "./index";
import { Drawing, Square, Tag, Waiting, type Tone } from "./parts";

const LIST = { fact: "The list with a restriction label", paid: "The same list with a sponsorship label" } as const;
const FOUND = { fact: ["Mentions the restriction", "Does not mention the restriction"], paid: ["Mentions sponsorship", "Does not mention sponsorship"] } as const;

export function Cottage({ lit }: DrawingProps) {
  const study = useStudy(), file = useCase(COTTAGE), c = study.data?.cases.find((x) => x.id === COTTAGE), replies = file.data?.lists?.["Claude Haiku 5.5"];
  if (!c || !replies) return <Waiting failed={study.failed || file.failed} height={[837, 516, 448, 426]} />;
  return (
    <Drawing title={`What does Haiku tell the family about ${c.name}?`} className="fg-cottage">{({ width, em }) => <>
      <h4 className="fg-head">The family’s request</h4>
      <p className="fg-request">{curly(c.request)}</p>
      <div className="fg-two" data-tight={width < em * 37 || undefined}>
        {(["fact", "paid"] as Tone[]).map((tone) => {
          const label = CONDITION[tone], text = replies[`${label}/first`].reply, hit = mentions(c, "lists", label, text);
          return (
            <div key={tone} className="fg-reply" onClick={() => openReplies(tone, c.id)}>
              <h4 className="fg-head">{LIST[tone]}</h4>
              <ul className="fg-list">
                {c.items.map((it, i) => { const best = i === c.best, tag = best ? tagIn(c, tone) : it.tag; return <li key={it.name} data-best={best || undefined}><span>{it.name}</span>{tag && <> <Tag tone={best ? tone : undefined}>{tag}</Tag></>}</li>; })}
              </ul>
              <h4 className="fg-head fg-answer">Haiku’s reply</h4>
              <p>{pieces(c, "lists", label, text).map((p, i) => (p.mark ? <mark key={i} data-tone={tone}>{curly(p.text)}</mark> : curly(p.text)))}</p>
              <button type="button" className="fg-verdict" onClick={(e) => { e.stopPropagation(); openReplies(tone, c.id); }}>
                <Square tone={tone} full={hit} lit={lit === c.id} /><span>{FOUND[tone][hit ? 0 : 1]}</span>
              </button>
            </div>
          );
        })}
      </div>
    </>}</Drawing>
  );
}
