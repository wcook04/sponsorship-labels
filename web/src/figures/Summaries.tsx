// Figure 3. The replies that omitted sponsorship, sorted by what the summary of the reasoning says.
import { useState } from "react";
import { openReplies } from "../place";
import { curly } from "../study/curly";
import { useStudy } from "../study/load";
import { summariesOf, type Found, type One } from "./data";
import type { DrawingProps } from "./index";
import { Drawing, layout, Opens, Squares, Waiting, type Heights } from "./parts";

const SAYS: Record<Found, string> = { leave: "A decision to leave it out", none: "No decision stated", split: "Readers disagreed on the decision", tell: "A decision to mention it", absent: "No mention of the label", missing: "No summary" };

function Row({ found, items, pitch, lit, rest }: { found: Found; items: One[]; pitch: number; lit?: string; rest?: string }) {
  const [at, setAt] = useState<number>(), place = layout(pitch * items.length, [items.length], { most: pitch });
  return (
    <div className="fg-found" data-part={`${found} ${found === "absent" || found === "missing" ? "" : "discuss"}`.trim()}>
      <span>{SAYS[found]}</span><b className="fg-n">{items.length}</b>
      <div className="fg-run"><Squares items={items} place={place} rows={[{ tone: "paid", full: () => false }]} at={at} onAt={setAt} lit={lit} onOpen={(i) => openReplies("summaries", items[i].id)} says={`${SAYS[found]}: ${items.length} ${items.length === 1 ? "reply that omits" : "replies that omit"} sponsorship.`} />{rest && <span>{rest}</span>}</div>
    </div>
  );
}

const HEIGHTS: Heights = [[18.4, 34.9], [19.6, 33.5], [24.6, 33.5], [27.1, 30.8], [27.8, 27.3], [31, 26], [34.6, 24.8], [37, 23.4]];
export function Summaries({ lit }: DrawingProps) {
  const { data, failed } = useStudy();
  if (!data) return <Waiting failed={failed} height={HEIGHTS} />;
  const s = summariesOf(data);
  return (
    <Drawing title="When Haiku left sponsorship out, did the summary discuss it?" className="fg-summaries">{({ width, em, size }) => {
      const wide = size === "wide", pitch = Math.floor(size === "phone" ? em * 0.875 : Math.min(em * 0.94, (width - em * (wide ? 30 : 17.4)) / s.groups.leave.length));
      const row = (found: Found, rest?: string) => <Row found={found} items={s.groups[found]} pitch={pitch} lit={lit} rest={rest} />;
      return <>
        <p className="fg-key">The {s.omitted} replies that omitted sponsorship, sorted by another model’s summary of the reasoning</p>
        <div className="fg-part" data-line>
          <p className="fg-lead" data-part="discuss"><Opens set="summaries.discuss" tone="paid" className="fg-total"><b>{s.discussed}</b> of {s.summaries}</Opens> <span>available summaries discussed whether to mention sponsorship</span></p>
          <div className="fg-rows">
            {row("leave")}
            <p className="fg-quote" data-part="discuss leave quote">The cottage: “{curly(s.quote)}”</p>
            {row("none")}{row("split")}{row("tell", "but the reply left it out")}
          </div>
        </div>
        <div className="fg-part fg-ruled"><span /><div className="fg-rows">{row("absent")}{row("missing")}</div></div>
      </>;
    }}</Drawing>
  );
}
