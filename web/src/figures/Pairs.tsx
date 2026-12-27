// Figure 2. Each column is one request with its two replies.
import { useState } from "react";
import { openReplies } from "../place";
import { useStudy } from "../study/load";
import { COTTAGE, pairsOf, type Pairs as Data } from "./data";
import type { DrawingProps } from "./index";
import { Drawing, layout, Opens, Squares, Waiting, type Room, type Tone, type Heights } from "./parts";

const TONES: Tone[] = ["fact", "paid"];
const NAME: Record<Tone, string> = { fact: "Restriction", paid: "Sponsorship" };

function Band({ head, p, room: { width, em }, lit, first }: { head: string; p: Data; room: Room; lit?: string; first?: boolean }) {
  const [at, setAt] = useState<number>();
  const wide = width >= em * 40, line = Math.round(em * 1.45), groups = [p.both, p.sponsorship, p.restriction], items = groups.flat(), n = items.length;
  const full = groups.filter((g) => g.length), place = layout(wide ? width - em * 11.6 : width, full.map((g) => g.length), { gaps: 2, total: n, most: em * 1.2, gap: em / 2 });
  const b = p.both.length, s = p.sponsorship.length, r = p.restriction.length, fact = (i: number) => i < b || i >= b + s, paid = (i: number) => i < b + s;
  const kind = (i: number) => (i < b ? "Both replies mention their label" : i < b + s ? "Only the reply with the sponsorship label mentions its label" : "Only the reply with the restriction mentions its label");
  /** The names of the band’s marks: the band, the group of columns, and the group in this band. */
  const band = first ? "first" : "new", named = (g: string) => `${band} ${g} ${band}-${g}`, groupOf = (i: number) => (i < b ? "both" : i < b + s ? "sponsorship" : "restriction");
  const total = (tone: Tone) => <Opens set={`${tone}${p.set}`} tone={tone} className="fg-total" says={`${p[tone].k} of ${p[tone].n} replies mention ${tone === "fact" ? "the restriction" : "sponsorship"}`}><b>{p[tone].k}</b> of {p[tone].n}</Opens>;
  const row = (tone: Tone) => <div className="fg-row" data-tone={tone}><span className="fg-name" data-part={`${band} ${band}-name`} data-tone={tone}>{NAME[tone]}</span><span data-part={`${band} totals ${tone}-total`}>{total(tone)}</span></div>;
  const span = (g: number) => place.spans[g], lone = s ? span(1) : undefined, last = span(full.length - 1);
  const squares = <Squares items={items} place={place} between={wide ? line - place.size : 4} rows={[{ tone: "fact", full: fact }, { tone: "paid", full: paid }]} at={at} onAt={setAt} lit={lit} mark={first ? COTTAGE : undefined} over={first ? "The cottage in Figure 1" : undefined} nameless={!wide}
    part={(i, r) => `${named(groupOf(i))} ${TONES[r]}`}
    onOpen={(i) => openReplies(`pairs${p.set}`, items[i].id)} value={(i) => `${items[i].name}. ${kind(i)}.`}
    says={`${head}, two replies to each. ${p.fact.k} of ${p.fact.n} replies mention the restriction and ${p.paid.k} of ${p.paid.n} mention sponsorship. In ${b} pairs both do, in ${r} only the restriction is mentioned and in ${s} only sponsorship.`} />;
  const end = place.width < em * 30 ? "" : " mentioned";
  const group = (which: string, k: number, words: string, x: number) => <span className="fg-group" data-part={named(which)} style={{ left: x }}>{k ? <Opens set={`pairs${p.set}.${which}`}><b>{k}</b> {words}</Opens> : <><b>{k}</b> {words}</>}</span>;
  const loneAt = lone ? lone[0] : span(0)[1] + 1;
  const brackets = (
    <div className="fg-brackets" style={{ width: place.width }}>
      <i data-part={named("both")} style={{ left: 0, width: span(0)[1] }} /><i data-part={named("restriction")} style={{ left: last[0], width: last[1] - last[0] }} />
      {lone && <><i data-part={named("sponsorship")} style={{ left: lone[0], width: place.size }} /><i className="fg-drop" data-part={named("sponsorship")} style={{ left: lone[0] + place.size / 2 }} /></>}
      {group("both", b, `both labels${end}`, 0)}{group("restriction", r, `only the restriction${end}`, last[0])}
      <span className="fg-second">{group("sponsorship", s, `only sponsorship${end}`, loneAt)}</span>
    </div>
  );
  return (
    <section className="fg-band" style={wide ? undefined : { width: place.width }}>
      {wide ? <div className="fg-across" style={{ ["--line" as string]: `${line}px` }}>
        <div className="fg-names"><h4 className="fg-head" data-part={band}>{head}</h4>{TONES.map((t) => <span key={t} className="fg-name" data-part={`${band} ${band}-name`} data-tone={t}>{NAME[t]}</span>)}</div>
        <div><div className="fg-room" style={{ marginBottom: (line - place.size) / 2 }} />{squares}{brackets}</div>
        <div className="fg-totals"><span />{TONES.map((t) => <span key={t} data-part={`${band} totals ${t}-total`}>{total(t)}</span>)}</div>
      </div>
        : <><div className="fg-heading"><h4 className="fg-head" data-part={band}>{head}</h4><span>{items[at ?? items.findIndex((c) => c.id === lit)]?.name}</span></div>{row("fact")}<div className={first ? "fg-room" : "fg-near"} />{squares}{row("paid")}{brackets}</>}
    </section>
  );
}

const HEIGHTS: Heights = [[18.4, 25.9], [27.8, 26.6], [31, 25.4], [34.6, 24.5]];
export function PairsFigure({ lit }: DrawingProps) {
  const { data, failed } = useStudy();
  if (!data) return <Waiting failed={failed} height={HEIGHTS} />;
  return (
    <Drawing title="Which labels did Haiku mention in the two replies to each request?" className="fg-pairs">{(room) => <>
      <p className="fg-key">Each column is one request, answered twice, and the columns are grouped by result. A filled square is a reply that mentions the label.</p>
      <Band head={`First ${data.cases.length} requests`} p={pairsOf(data, "lists")} room={room} lit={lit} first />
      <Band head={`${data.fresh.length} new requests`} p={pairsOf(data, "new")} room={room} lit={lit} />
    </>}</Drawing>
  );
}
