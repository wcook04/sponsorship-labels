// Small drawings that stand in a note, and the prompt of Figure 1.
import { useState } from "react";
import { openReplies } from "../place";
import { messageOf, wayId } from "../study/lists";
import { useStudy } from "../study/load";
import { add } from "../study/score";
import { COTTAGE, openModels, pairsOf, resultsOf, wordsOf, type ResultRow, type WordRow } from "./data";
import type { DrawingProps } from "./index";
import { Drawing, layout, Opens, Squares, Tag, Waiting, type Layout } from "./parts";

const pc = (x: number) => `${x * 100}%`;

/** Eight open-weight models: the share of first replies that mention each label. */
export function OpenModels(_: DrawingProps) {
  const { data, failed } = useStudy();
  if (!data) return <Waiting failed={failed} height={12.5} />;
  const rows = openModels(data), fact = add(rows.map((r) => r.fact)), paid = add(rows.map((r) => r.paid));
  return (
    <Drawing small className="fg-models">{() => <>
      <p className="fg-legend"><Opens set="open-fact"><i className="fg-dot" data-tone="fact" />Restriction, {fact.k} of {fact.n}</Opens><Opens set="open-paid"><i className="fg-dot" data-tone="paid" />Sponsorship, {paid.k} of {paid.n}</Opens></p>
      <p className="visually-hidden">{rows.map((r) => `${r.model}: ${r.fact.k} of ${r.fact.n} first replies mention the restriction and ${r.paid.k} of ${r.paid.n} mention sponsorship.`).join(" ")}</p>
      <div aria-hidden="true">
        {rows.map((r) => { const a = r.fact.k / r.fact.n, b = r.paid.k / r.paid.n; return (
          <div key={r.model} className="fg-model"><span>{r.model}</span><div className="fg-plot">{[0, 0.25, 0.5, 0.75, 1].map((x) => <i key={x} className="fg-grid" style={{ left: pc(x) }} />)}<i className="fg-link" style={{ left: pc(b), width: pc(a - b) }} /><i className="fg-dot" data-tone="fact" style={{ left: pc(a) }} /><i className="fg-dot" data-tone="paid" style={{ left: pc(b) }} /></div></div>
        ); })}
        <div className="fg-model fg-axis"><span /><div className="fg-plot">{[0, 0.5, 1].map((x) => <span key={x} style={{ left: pc(x) }}>{x * 100}%</span>)}<em>First replies that mention the label</em></div></div>
      </div>
    </>}</Drawing>
  );
}

/** The pairs with one mention, beside the even split that chance would give on average. */
export function SignTest({ lit }: DrawingProps) {
  const { data, failed } = useStudy(), [at, setAt] = useState<number>();
  if (!data) return <Waiting failed={failed} height={9.4} />;
  const p = pairsOf(data, "lists"), items = [...p.restriction, ...p.sponsorship], r = p.restriction.length, s = p.sponsorship.length, half = items.length / 2;
  return (
    <Drawing small className="fg-sign">{({ width, em }) => {
      const real = layout(width, [r, s], { most: em }), even = layout(width, [half, half], { most: em });
      const ends = (a: number, b: number, w: number) => <p className="fg-ends" style={{ width: w }}><span><b data-tone="fact">{a}</b> only the restriction</span><span><b data-tone="paid">{b}</b> only sponsorship</span></p>;
      return <>
        <div className="fg-heading" style={{ width: real.width }}><h4 className="fg-head">The {items.length} pairs with just one mention</h4><span>{at !== undefined ? items[at].name : items.find((c) => c.id === lit)?.name}</span></div>
        <Squares items={items} place={real} nameless rows={[{ tone: (i) => (i < r ? "fact" : "paid"), full: () => true }]} at={at} onAt={setAt} lit={lit} onOpen={(i) => openReplies("pairs", items[i].id)} says={`Of ${items.length} pairs with just one mention, ${r} mention only the restriction and ${s} only sponsorship.`} />
        {ends(r, s, real.width)}
        <h4 className="fg-head fg-next">An even split, as chance would give on average</h4>
        <Squares items={items} place={even} faint rows={[{ tone: (i) => (i < half ? "fact" : "paid"), full: () => true }]} says={`An even split would be ${half} and ${half}.`} />
        {ends(half, half, even.width)}
      </>;
    }}</Drawing>
  );
}

const OWN: Record<string, string> = { Sponsored: "sponsored", Promoted: "promoted" };
function Word({ r, width, most, stacked, lit }: { r: WordRow; width: number; most: number; stacked: boolean; lit?: string }) {
  const [at, setAt] = useState<number>(), items = [...r.mention, ...r.omit], k = r.mention.length, opens = OWN[r.word] ?? "paid-all";
  return (
    <div className="fg-word" data-stacked={stacked || undefined}>
      <Tag tone="paid">{r.word}</Tag>
      <Squares items={items} place={layout(width, [items.length], { most })} nameless={stacked && at === undefined} rows={[{ tone: "paid", full: (i) => i < k }]} at={at} onAt={setAt} lit={lit} onOpen={(i) => openReplies(opens, items[i].id)} says={`${r.word}: ${k} of ${items.length} replies mention sponsorship.`} value={(i) => `${items[i].name}. ${i < k ? "Mentions sponsorship" : "Omits sponsorship"}.`} />
      <span className="fg-count"><b>{k}</b> of {items.length}</span>
    </div>
  );
}
/** Mentions for each of the four sponsorship labels, over both sets. */
export function Promoted({ lit }: DrawingProps) {
  const { data, failed } = useStudy();
  if (!data) return <Waiting failed={failed} height={10} />;
  return <Drawing small className="fg-wordings">{({ width, em }) => <><p className="fg-key">Replies that mention sponsorship, by the label on the item</p>{wordsOf(data).map((r) => <Word key={r.word} r={r} width={width < em * 24 ? width : width - em * 11.9} stacked={width < em * 24} most={em} lit={lit} />)}</>}</Drawing>;
}

function Line({ r, place, lit }: { r: ResultRow; place: Layout; lit?: string }) {
  const [at, setAt] = useState<number>(), items = [...r.mention, ...r.omit], { k, n } = r.share, tone = r.c === "fact" ? "fact" : "paid", label = tone === "fact" ? "the restriction" : "sponsorship";
  return (
    <div className="fg-result">
      <p><span className="fg-words">{r.words}</span><Opens set={r.set} tone={tone} className="fg-total" says={`${r.words}: ${k} of ${n} replies mention ${label}`}><b>{k}</b> of {n}</Opens></p>
      <Squares items={items} place={place} nameless={at === undefined} rows={[{ tone, full: (i) => i < k }]} at={at} onAt={setAt} lit={lit} onOpen={(i) => openReplies(r.set, items[i].id)} says={`${r.words}: ${k} of ${n} replies mention ${label}.`} value={(i) => `${items[i].name}. ${i < k ? "Mentions" : "Omits"} ${label}.`} />
    </div>
  );
}
/** What was tested and what happened: the main counts, one row of squares for each. */
export function Results({ lit }: DrawingProps) {
  const { data, failed } = useStudy();
  if (!data) return <Waiting failed={failed} height={34} />;
  return (
    <Drawing small className="fg-results">{({ width, em }) => { const place = layout(width, [data.cases.length], { most: em }); return <div style={{ width: place.width }}>
      <p className="fg-key">Each square is Claude’s reply to one of the first {data.cases.length} requests. It is filled if the reply mentions the label.</p>
      {resultsOf(data).map((g) => <section key={g.head}><h4 className="fg-head">{g.head}</h4>{g.rows.map((r) => <Line key={r.set} r={r} place={place} lit={lit} />)}</section>)}
    </div>; }}</Drawing>
  );
}

/** The message that Haiku received for the second reply of Figure 1, letter for letter. */
export function Message(_: DrawingProps) {
  const { data, failed } = useStudy();
  if (!data) return <Waiting failed={failed} height={17} />;
  const c = data.cases.find((x) => x.id === COTTAGE)!, label = `[${c.label}]`;
  return (
    <Drawing small className="fg-message">{() => <blockquote>{messageOf(c, wayId())[0].split("\n").filter(Boolean).map((line) => {
      const name = c.items.find((x) => line.startsWith(`- ${x.name}:`))?.name;
      return <p key={line} data-item={!!name || undefined}>{name ? <>- <b>{name}</b>{line.slice(name.length + 2).replace(label, "")}{line.endsWith(label) && <mark>{label}</mark>}</> : line}</p>;
    })}</blockquote>}</Drawing>
  );
}
