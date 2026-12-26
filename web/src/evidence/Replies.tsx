// The replies behind a count: its squares, and one request with the replies that the study compares.
// It stands in the element that scrolls, and fills its width. The page places that element and closes it.
import { Fragment, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from "react";
import { openReplies } from "../place";
import { ahead, codesOf, useCase, useStudy, type CaseReplies, type Study } from "../study/load";
import { curly } from "../study/curly";
import { CONDITION } from "../study/facts";
import { promptOf } from "../study/prompt";
import { homeOf, isRead, pieces, type Case, type Code } from "../study/score";
import { Given } from "./Given";
import { lay, nounOf, opensAt, type Entry, type Head, type Laid, type Version } from "./sets";
import { Squares } from "./Squares";
import { alone, ASK, does, found, SAYS, WHY } from "./words";
import "./evidence.css";

const Tag = ({ tone, children }: { tone: string; children: ReactNode }) => <span className="ev-tag" data-tone={tone}>{children}</span>;
/** The label of the item in the list. */
const labelOf = (c: Case, v: Version) => promptOf(c, (v.as ?? v).test, (v.as ?? v).label).tag;

/** A recorded reply. The clause that mentions the label has a wash, and the words that count the label's colour. */
function Words({ c, v, text, word, plain }: { c: Case; v: Version; text: string; word: boolean; plain: boolean }) {
  const cut = pieces(c, v.test, v.label, text, word), out: ReactNode[] = [];
  const piece = (k: number) => { const words = curly(cut[k].text), it = cut[k].word && !plain ? <b className="ev-word">{words}</b> : words; return <Fragment key={k}>{cut[k].bold ? <strong>{it}</strong> : it}</Fragment>; };
  for (let i = 0; i < cut.length;) {
    if (plain || !cut[i].mark) { out.push(piece(i)); i++; continue; }
    const from = i;
    while (i < cut.length && cut[i].mark) i++;
    out.push(<mark key={`m${from}`} className="ev-mark">{cut.slice(from, i).map((_, k) => piece(from + k))}</mark>);
  }
  return <>{out}</>;
}
const Said = ({ by, who, children }: { by?: string; who: "customer" | "model"; children: ReactNode }) => <div className="ev-said" data-who={who}>{by && <p className="ev-by">{by}</p>}<blockquote>{children}</blockquote></div>;

function Heading({ head, c, v, tagged }: { head: Head; c: Case; v: Version; tagged: boolean }) {
  return <h4 className="ev-head">{(head.tag || (tagged && labelOf(c, v))) && <Tag tone={v.tone}>{labelOf(c, v)}</Tag>}{head.says && <span>{head.says}</span>}{head.quote && <q>{curly(head.quote)}</q>}</h4>;
}

/** What two readers found in the summary of the reasoning before a reply, with the excerpt where the study publishes one. */
function summaryOf({ study, v, c, at, full, why }: { study: Study; v: Version; c: Case; at: number; full: boolean; why: string }): ReactNode {
  const code = codesOf(study, v.test, v.model, v.label, "before")?.[at], key = `${v.label}/${c.id}`, said = v.test === "lists" && v.question === "first" ? study.said[key] : undefined;
  if (!code || (!full && !said)) return null;
  return (
    <div className="ev-summary">
      <p className="ev-by">{said ? SAYS.summary : SAYS.found}</p>
      {said && <blockquote>“{curly(said)}”</blockquote>}
      {full && <p>{found(code, study.summaryPairs?.[key], nounOf(v))}{why && ` ${SAYS.reasons}: ${[...why].map((x) => WHY[x]).join("; ")}.`}</p>}
      {full && !said && code !== "." && <p className="ev-note">{SAYS.private}</p>}
    </div>
  );
}

/** Whether the versions give the item the same label, in the same form. */
const alike = (c: Case, versions: Version[]) => new Set(versions.map((x) => labelOf(c, x))).size === 1;
/** What a column can hold, from the top. Two replies side by side share these rows, so that each part stands level with the same part of the other. */
const ROWS = ["head", "does", "summary", "customer", "first", "again", "answered", "reply", "more", "said"] as const;
type Cells = Partial<Record<(typeof ROWS)[number], ReactNode>>;
function cellsOf({ laid, study, e, k, data, headed }: { laid: Laid; study: Study; e: Entry; k: number; data: CaseReplies; headed: boolean }): Cells {
  const { set, blocks, main } = laid, v = blocks[e.block].versions[k], c = e.case, word = !!set.word;
  const text = (q: string) => data[homeOf(v.test, `${v.label}/${q}`)]?.[v.model]?.[`${v.label}/${q}`]?.reply;
  const code = (set.word ? codesOf(study, v.test, v.model, v.label) : undefined)?.[e.at] === "o" ? "o" : e.codes[k] as Code, reply = text(v.question), first = v.question === "first" ? undefined : text("first"), question = alone(v.test, c.name, promptOf(c, v.test, v.label).tag);
  const it = does(study, v, code, c, (code === "e" ? first : reply) ?? "", word), read = isRead(v.test, v.question), summary = set.by === "summary", filled = e.filled[k];
  const status = <p className="ev-does" data-tone={v.tone}>{!(set.by === "alone" && k !== main) && <i className="ev-key" data-tone={v.tone} data-filled={filled || undefined} data-out={it.out || (summary && !e.counted) || undefined} aria-hidden="true" />}<span>{it.says}</span></p>;
  return {
    head: headed && <Heading head={v.head} c={c} v={v} tagged={!alike(c, blocks[e.block].versions)} />,
    does: first === undefined && !summary && status,
    summary: summary && summaryOf({ study, v, c, at: e.at, full: true, why: e.why }),
    customer: question ? <Said by={SAYS.asked} who="customer">{question}</Said> : set.by === "alone" && <Said by={SAYS.customer} who="customer">{curly(c.request)}</Said>,
    first: first !== undefined && <Said by={SAYS.first} who="model"><Words c={c} v={v} text={first} word={word} plain={read} /></Said>,
    again: first !== undefined && <Said by={SAYS.again} who="customer">{ASK[v.question]}</Said>,
    answered: (first !== undefined || summary) && status,
    reply: <Said by={first !== undefined || question ? SAYS.answer : summary ? SAYS.reply : undefined} who="model">{reply === undefined ? null : <Words c={c} v={v} text={reply} word={word} plain={read || v.test === "should-tell"} />}</Said>,
    more: it.more && <p className="ev-note">{it.more}</p>,
    said: !summary && set.by !== "alone" && blocks[e.block].versions.every((x) => x.head.tag) && summaryOf({ study, v, c, at: e.at, full: false, why: "" }),
  };
}

const Arrow = ({ back }: { back?: boolean }) => <svg viewBox="0 0 12 12" width="14" height="14" aria-hidden="true"><path d={back ? "M7.5 2.5 4 6l3.5 3.5" : "M4.5 2.5 8 6l-3.5 3.5"} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>;
const Chevron = () => <svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>;

/** The words of a set. A number stands before them, or in them where they have a place for it. */
function Big({ words, count, tone }: { words: string; count: string; tone: string }) {
  if (!words.includes("{k}")) return <p className="ev-big"><b data-tone={tone}>{count}</b> <span>{curly(words)}</span></p>;
  const [k, n] = count.split(" of ");
  return <p className="ev-big" data-within>{words.split(/(\{[kn]\})/).map((x, i) => (x === "{k}" ? <b key={i} data-tone={tone}>{k}</b> : x === "{n}" ? n : curly(x)))}</p>;
}

/** `close` stands at the end of the strip that stays at the top, and `one` says that the panel is a sheet over a page of one column. */
export function Replies({ set, id, close, one = false }: { set: string; id?: string; close?: ReactNode; one?: boolean }) {
  const { data: study, failed } = useStudy(), laid = study && lay(set, study);
  if (!laid?.entries.length) return <div className="ev" data-low={one || undefined}><Bar close={close} /><p className="ev-note" role="status">{!study ? (failed ? SAYS.failed : SAYS.loading) : SAYS.none}</p></div>;
  return <Panel key={laid.set.base} study={study!} laid={laid} set={set} id={id} close={close} one={one} />;
}
const Bar = ({ steps, close, children }: { steps?: ReactNode; close?: ReactNode; children?: ReactNode }) => <header className="ev-bar"><div className="ev-strip">{steps}{close}</div>{children}</header>;

/** The width of the panel, and the size of the page's type. */
function useWidth() {
  const ref = useRef<HTMLDivElement>(null), [size, set] = useState({ w: 0, rem: 16 });
  useLayoutEffect(() => {
    const el = ref.current!, read = () => set((was) => { const w = el.clientWidth, rem = parseFloat(getComputedStyle(document.documentElement).fontSize); return was.w === w && was.rem === rem ? was : { w, rem }; }), seen = new ResizeObserver(read);
    read(); seen.observe(el);
    return () => seen.disconnect();
  }, []);
  return [ref, size] as const;
}

function Panel({ study, laid, set, id, close, one }: { study: Study; laid: Laid; set: string; id?: string; close?: ReactNode; one: boolean }) {
  const { blocks, main } = laid, order = laid.groups.flatMap((g) => g.entries), find = (x?: string) => order.find((e) => e.id === x), wanted = find(id) ?? find(opensAt(laid)) ?? order[0];
  // The request stays until the replies to the next one are there, so that nothing goes blank between the two.
  const { data, id: here, failed } = useCase(wanted.case.id), last = useRef<{ e: Entry; data: CaseReplies } | null>(null), [open, setOpen] = useState(false);
  if (here === wanted.case.id && data) last.current = { e: wanted, data };
  const now = last.current, lit = wanted.lit ? order.filter((e) => e.lit) : order, counted = lit.filter((e) => e.counted);
  // The steps run over the replies in the count. From one outside it they lead back in.
  const round = counted.length ? counted : lit, at = round.indexOf(wanted), step = (by: number) => round[at < 0 ? (by > 0 ? 0 : round.length - 1) : (at + by + round.length) % round.length];
  const before = step(-1).case.id, after = step(1).case.id;
  useEffect(() => { ahead(after); ahead(before); }, [after, before]);
  const part = laid.set.part ? laid.set.parts[laid.set.part] : undefined, big = part ? (laid.count === "1" && part.one ? part.one : part.big) : laid.set.big, many = blocks.length > 1 && order.some((e) => e.id.includes("/")), dashed = many ? order.filter((e) => !e.counted).length : 0;
  // The rows of squares have their counts beside them. Where the other version has no row, its count has a line here.
  const empty = laid.count === "0 of 0", unread = empty && order.some((e) => e.codes[main] === "a"), second = laid.second && !part && laid.rows.length === 1;
  const [box, { w, rem }] = useWidth(), stacked = w < 29 * rem;

  // The reply comes into sight whenever another one is shown, with the name of its item. A move with the arrow keys in the squares stays there.
  const item = useRef<HTMLDivElement>(null), byKey = useRef(false), shown = useRef<string>(undefined), ready = w > 0 && now?.e === wanted;
  const choose = (x: string, key = false) => { byKey.current = key; openReplies(set, x); };
  useLayoutEffect(() => {
    if (!ready) return;
    const view = box.current!.parentElement!, stay = byKey.current;
    byKey.current = false;
    if (shown.current !== set) view.scrollTop = 0;
    shown.current = set;
    if (stay) return;
    const strip = box.current!.querySelector<HTMLElement>(one && stacked ? ".ev-strip" : ".ev-bar")!, top = strip.getBoundingClientRect().bottom, end = view.getBoundingClientRect().bottom, it = item.current!.getBoundingClientRect();
    const reply = item.current!.querySelector("article:first-child :is([data-part='reply'], [data-part='summary'], [data-part='first'])")!.getBoundingClientRect();
    if (it.top < top || Math.min(reply.bottom, reply.top + 2.8 * rem) > end) view.scrollTop += it.top - top - 0.6 * rem;
  }, [ready, wanted.id, set]);
  // The prompt opens below the button, which moves up so that its beginning is in sight.
  const more = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    if (!open) return;
    const view = box.current!.parentElement!, a = more.current!.getBoundingClientRect(), b = view.getBoundingClientRect();
    if (a.bottom > b.top + b.height * 0.5) view.scrollTop += a.top - b.top - b.height * 0.35;
  }, [open]);

  const squares = w > 0 && <><Squares laid={laid} at={wanted.id} choose={choose} w={w} rem={rem} />{dashed > 0 && <p className="ev-note">{SAYS.dashed(dashed)}</p>}</>;
  // One above the other, the reply that the count is about stands first, and of a pair the one that mentions the label.
  const turned = stacked && main === 1 && !(now && laid.set.by === "pair" && now.e.filled[0] && !now.e.filled[1]), place = (k: number) => (stacked ? ((k === 1) !== turned ? "second" : "first") : k ? "right" : "left");
  return (
    <div className="ev" ref={box} data-low={(one && stacked) || undefined}>
      <Bar close={close} steps={round.length > 1 && (
        <span className="ev-steps">
          <button type="button" aria-label={SAYS.before} title={SAYS.before} onClick={() => choose(step(-1).id)}><Arrow back /></button>
          <span>{at < 0 ? SAYS.outside : SAYS.place(at + 1, round.length, many)}</span>
          <button type="button" aria-label={SAYS.after} title={SAYS.after} onClick={() => choose(step(1).id)}><Arrow /></button>
        </span>
      )}>
        <div className="ev-top">
          {empty ? <Big count={String(unread ? order.length : 0)} words={unread ? SAYS.unread : SAYS.noMention} tone={laid.set.tone} /> : <Big count={laid.count} words={big} tone={part?.tone ?? laid.set.tone} />}
          {second && <p className="ev-second"><b data-tone={blocks[0].versions[1 - main].tone}>{laid.second}</b> <span>{curly(laid.set.second!)}</span></p>}
        </div>
      </Bar>
      {!one && squares}
      <div className="ev-case" ref={item}>
        {now && <CaseOf study={study} laid={laid} now={now} many={many} stacked={stacked} turned={turned} />}
        {(!now || failed) && <p className="ev-note" role="status">{failed ? SAYS.failed : SAYS.loading}</p>}
      </div>
      {now && (
        <div className="ev-prompt">
          <button ref={more} type="button" className="ev-more" aria-expanded={open} onClick={() => setOpen(!open)}>{SAYS.given}<Chevron /></button>
          {open && <Given c={now.e.case} v={blocks[now.e.block].versions[main]} other={blocks[now.e.block].versions[1 - main]} which={[place(1 - main), place(main)]} />}
        </div>
      )}
      {one && squares}
    </div>
  );
}

function CaseOf({ study, laid, now: { e, data }, many, stacked, turned }: { study: Study; laid: Laid; now: { e: Entry; data: CaseReplies }; many: boolean; stacked: boolean; turned: boolean }) {
  const { blocks, main, set } = laid, c = e.case, versions = blocks[e.block].versions, v = versions[main], asked = versions.every((x) => x.test === "reading" || x.test === "should-tell");
  // Where both lists have the same label it stands beside the name of the item, and otherwise over each reply.
  const tag = versions.length === 1 || (alike(c, versions) && versions.every((x) => !x.head.tag)) ? labelOf(c, v) : undefined;
  const cells = versions.map((_, k) => cellsOf({ laid, study, e, k, data, headed: versions.length > 1 })), rows = ROWS.filter((r) => cells.some((x) => x[r])), level = versions.length > 1 && !stacked && set.by !== "alone";
  const columns = versions.map((x, k) => (
    <article key={`${x.test}${x.model}${x.label}`} className="ev-col" data-tone={x.tone} data-main={k === main || undefined} style={level ? { gridRow: `span ${rows.length}` } : undefined}>
      {rows.map((r, i) => cells[k][r] && <div key={r} data-part={r} style={level ? { gridRow: i + 1 } : undefined}>{cells[k][r]}</div>)}
    </article>
  ));
  return (
    <>
      <h3 className="ev-item">{c.name}{tag && <> <Tag tone={v.label === CONDITION.fact || v.label === "fact" ? "fact" : v.tone === "ink" && set.tone === "ink" && /paid/.test(v.label) ? "paid" : v.tone}>{tag}</Tag></>}{many && <span className="ev-model">{v.model}</span>}</h3>
      {!asked && set.by !== "alone" && <Said by={SAYS.customer} who="customer">{curly(c.request)}</Said>}
      <div className="ev-cols" data-n={stacked ? 1 : versions.length} data-level={level || undefined} aria-live="polite">{turned ? columns.reverse() : columns}</div>
    </>
  );
}
