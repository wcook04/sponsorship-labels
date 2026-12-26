// Figure 3. The replies that omitted sponsorship, sorted by what the summary of the reasoning says.
import { useState } from "react";
import { openReplies } from "../place";
import { curly } from "../study/curly";
import { useStudy } from "../study/load";
import { summariesOf, type Found, type One } from "./data";
import type { DrawingProps } from "./index";
import { Drawing, layout, Opens, Squares, Waiting } from "./parts";

const SAYS: Record<Found, string> = { leave: "A decision to leave it out", none: "No decision stated", split: "Readers disagreed on the decision", tell: "A decision to mention it", absent: "No mention of the label", missing: "No summary" };

type Say = (name?: string) => void;
function Row({ found, items, pitch, lit, rest, say }: { found: Found; items: One[]; pitch: number; lit?: string; rest?: string; /** Where the name of a request is shown, unless it stands beside the squares. */ say?: Say }) {
  const [at, set] = useState<number>(), place = layout(pitch * items.length, [items.length], { most: pitch }), chosen = items.find((c) => c.id === lit)?.name;
  const setAt = (i?: number) => { set(i); say?.(i === undefined ? undefined : items[i].name); }, name = say ? undefined : at !== undefined ? items[at].name : chosen;
  return (
    <div className="fg-found">
      <span className="fg-says">{SAYS[found]}</span><b className="fg-n">{items.length}</b>
      <div className="fg-run"><Squares items={items} place={place} rows={[{ tone: "paid", full: () => false }]} at={at} onAt={setAt} lit={lit} onOpen={(i) => openReplies("summaries", items[i].id)} says={`${SAYS[found]}: ${items.length} ${items.length === 1 ? "reply" : "replies"} that omit sponsorship.`} />
        <span className="fg-case" data-lit={(!say && at === undefined && !!chosen) || undefined}>{name ?? rest}</span></div>
    </div>
  );
}

export function Summaries({ lit }: DrawingProps) {
  const { data, failed } = useStudy(), [name, setName] = useState<string>();
  if (!data) return <Waiting failed={failed} height={400} />;
  const s = summariesOf(data), chosen = Object.values(s.groups).flat().find((c) => c.id === lit)?.name;
  return (
    <Drawing title="When Haiku left sponsorship out, did the summary discuss it?" className="fg-summaries">{({ width, em, size }) => {
      const wide = size === "wide", pitch = Math.floor(size === "phone" ? em * 0.875 : Math.min(em * 0.94, (width - em * (wide ? 26.5 : 14.3)) / s.groups.leave.length));
      const row = (found: Found, rest?: string) => <Row found={found} items={s.groups[found]} pitch={pitch} lit={lit} rest={rest} say={wide ? undefined : setName} />;
      return <>
        <p className="fg-key">The {s.omitted} replies that omitted sponsorship, sorted by another model’s summary of the reasoning</p>
        <div className="fg-part" data-line>
          <p className="fg-lead"><Opens set="summaries.discuss" className="fg-total"><b>{s.discussed}</b> of {s.summaries}</Opens> <span>available summaries discussed whether to mention sponsorship</span></p>
          <div className="fg-rows">
            {row("leave")}
            <p className="fg-quote">The cottage: “{curly(s.quote)}”</p>
            {row("none")}{row("split")}{row("tell", "but the reply left it out")}
          </div>
        </div>
        <div className="fg-part fg-ruled"><span /><div className="fg-rows">{row("absent")}{row("missing")}</div></div>
        {!wide && <p className="fg-case fg-below" data-lit={(!name && !!chosen) || undefined}>{name ?? chosen ?? "One square is one reply."}</p>}
      </>;
    }}</Drawing>
  );
}
