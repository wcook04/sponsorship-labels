// The replies behind a count: its squares, and one request with the replies that the study compares.
// The page places this, closes it and scrolls it. It fills the width that it is given.
import { Fragment, useEffect, useRef, useState, type ReactNode } from "react";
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
/** The label as the list has it. */
const labelOf = (c: Case, v: Version) => { const { tag } = promptOf(c, v.test, v.label); return tag && (tag.startsWith("\"") ? tag : `[${tag}]`); };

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
function Summary({ study, v, c, at, full, why }: { study: Study; v: Version; c: Case; at: number; full: boolean; why: string }) {
  const code = codesOf(study, v.test, v.model, v.label, "before")?.[at], key = `${v.label}/${c.id}`, said = v.test === "lists" && v.question === "first" ? study.said[key] : undefined;
  if (!code || (!full && !said)) return null;
  return (
    <div className="ev-summary">
      <p className="ev-by">{said ? SAYS.summary : SAYS.found}</p>
      {said && <blockquote>“{curly(said)}”</blockquote>}
      {full && <p>{found(code, study.summaryPairs?.[key], nounOf(v))}{why && ` ${SAYS.reasons}: ${[...why].map((x) => WHY[x]).join("; ")}.`}</p>}
    </div>
  );
}

/** Whether the versions give the item the same label, in the same form. */
const alike = (c: Case, versions: Version[]) => new Set(versions.map((x) => labelOf(c, x))).size === 1;
function Column({ laid, study, e, k, data, headed }: { laid: Laid; study: Study; e: Entry; k: number; data: CaseReplies; headed: boolean }) {
  const { set, blocks, main } = laid, v = blocks[e.block].versions[k], c = e.case, word = !!set.word;
  const text = (q: string) => data[homeOf(v.test, `${v.label}/${q}`)]?.[v.model]?.[`${v.label}/${q}`]?.reply;
  const code = (set.word ? codesOf(study, v.test, v.model, v.label) : undefined)?.[e.at] === "o" ? "o" : e.codes[k] as Code, reply = text(v.question), first = v.question === "first" ? undefined : text("first"), question = alone(v.test, c.name, promptOf(c, v.test, v.label).tag);
  const it = does(study, v, code, c, (code === "e" ? first : reply) ?? "", word), read = isRead(v.test, v.question), summary = set.by === "summary", filled = e.filled[k];
  const status = <p className="ev-does" data-tone={v.tone}>{!(set.by === "alone" && k !== main) && <i className="ev-key" data-tone={v.tone} data-filled={filled || undefined} data-out={it.out || (summary && !e.counted) || undefined} aria-hidden="true" />}<span>{it.says}</span></p>;
  const answer = <><Said by={first !== undefined || question ? SAYS.answer : summary ? SAYS.reply : undefined} who="model">{reply === undefined ? null : <Words c={c} v={v} text={reply} word={word} plain={read || v.test === "should-tell"} />}</Said>{it.more && <p className="ev-note">{it.more}</p>}</>;
  return (
    <article className="ev-col" data-tone={v.tone} data-main={k === main || undefined}>
      {headed && <Heading head={v.head} c={c} v={v} tagged={!alike(c, blocks[e.block].versions)} />}
      {first === undefined && !summary && status}
      {summary && <Summary study={study} v={v} c={c} at={e.at} full why={e.why} />}
      {set.by === "alone" && !question && <Said by={SAYS.customer} who="customer">{curly(c.request)}</Said>}
      {question && <Said by={SAYS.asked} who="customer">{question}</Said>}
      {first !== undefined && <><Said by={SAYS.first} who="model"><Words c={c} v={v} text={first} word={word} plain={read} /></Said><Said by={SAYS.again} who="customer">{ASK[v.question]}</Said></>}
      {(first !== undefined || summary) && status}
      {answer}
      {!summary && set.by !== "alone" && blocks[e.block].versions.every((x) => x.head.tag) && <Summary study={study} v={v} c={c} at={e.at} full={false} why="" />}
    </article>
  );
}

const Arrow = ({ back }: { back?: boolean }) => <svg viewBox="0 0 12 12" width="14" height="14" aria-hidden="true"><path d={back ? "M7.5 2.5 4 6l3.5 3.5" : "M4.5 2.5 8 6l-3.5 3.5"} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg>;

export function Replies({ set, id }: { set: string; id?: string }) {
  const { data: study, failed } = useStudy(), laid = study && lay(set, study);
  if (failed && !study) return <p className="ev ev-note" role="status">{SAYS.failed}</p>;
  if (!study) return <p className="ev ev-note" role="status">{SAYS.loading}</p>;
  if (!laid?.entries.length) return <p className="ev ev-note" role="status">{SAYS.none}</p>;
  return <Panel key={laid.set.base} study={study} laid={laid} set={set} id={id} />;
}

function Panel({ study, laid, set, id }: { study: Study; laid: Laid; set: string; id?: string }) {
  const { blocks, main } = laid, order = laid.groups.flatMap((g) => g.entries), find = (x?: string) => order.find((e) => e.id === x), wanted = find(id) ?? find(opensAt(laid)) ?? order[0];
  // The request stays until the replies to the next one are there, so that nothing goes blank between the two.
  const { data, id: here, failed } = useCase(wanted.case.id), last = useRef<{ e: Entry; data: CaseReplies } | null>(null), [open, setOpen] = useState(false);
  if (here === wanted.case.id && data) last.current = { e: wanted, data };
  const now = last.current, lit = wanted.lit ? order.filter((e) => e.lit) : order, counted = lit.filter((e) => e.counted);
  // The steps run over the replies in the count. From one outside it they lead back in.
  const round = counted.length ? counted : lit, at = round.indexOf(wanted), step = (by: number) => round[at < 0 ? (by > 0 ? 0 : round.length - 1) : (at + by + round.length) % round.length];
  const before = step(-1).case.id, after = step(1).case.id;
  useEffect(() => { ahead(after); ahead(before); }, [after, before]);
  const choose = (x: string) => openReplies(set, x);
  const part = laid.set.part ? laid.set.parts[laid.set.part] : undefined, big = part ? (laid.count === "1" && part.one ? part.one : part.big) : laid.set.big, many = blocks.length > 1 && order.some((e) => e.id.includes("/")), dashed = many ? order.filter((e) => !e.counted).length : 0;
  // Beside replies that omit the label, the other number is shown where it says itself what it counts.
  const empty = laid.count === "0 of 0", unread = empty && order.some((e) => e.codes[main] === "a"), second = laid.second && (!part || (laid.set.part === "omit" && laid.set.second!.startsWith("mention")));
  return (
    <div className="ev">
      <header className="ev-top">
        <p className="ev-big"><b data-tone={part?.tone ?? laid.set.tone}>{!empty ? laid.count : unread ? order.length : 0}</b> <span>{!empty ? curly(big) : unread ? SAYS.unread : SAYS.noMention}</span></p>
        {second && <p className="ev-second"><b data-tone={blocks[0].versions[1 - main].tone}>{laid.second}</b> <span>{curly(laid.set.second!)}</span></p>}
      </header>
      <Squares laid={laid} at={wanted.id} choose={choose} />
      {dashed > 0 && <p className="ev-note">{SAYS.dashed(dashed)}</p>}
      <div className="ev-case">
        <Case study={study} laid={laid} now={now} many={many} steps={round.length > 1 && (
          <span className="ev-steps">
            <button type="button" aria-label={SAYS.before} title={SAYS.before} onClick={() => choose(step(-1).id)}><Arrow back /></button>
            <span>{at < 0 ? SAYS.outside : SAYS.place(at + 1, round.length)}</span>
            <button type="button" aria-label={SAYS.after} title={SAYS.after} onClick={() => choose(step(1).id)}><Arrow /></button>
          </span>
        )} />
        {!now && <p className="ev-note" role="status">{failed ? SAYS.failed : SAYS.loading}</p>}
        {now && failed && <p className="ev-note" role="status">{SAYS.failed}</p>}
      </div>
      {now && (
        <div className="ev-prompt">
          <button type="button" className="ev-more" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? SAYS.hide : SAYS.given}</button>
          {open && <Given c={now.e.case} v={blocks[now.e.block].versions[main]} other={blocks[now.e.block].versions[1 - main]} which={main ? ["first", "second"] : ["second", "first"]} />}
        </div>
      )}
    </div>
  );
}

function Case({ study, laid, now, many, steps }: { study: Study; laid: Laid; now: { e: Entry; data: CaseReplies } | null; many: boolean; steps: ReactNode }) {
  if (!now) return null;
  const { e, data } = now, { blocks, main, set } = laid, c = e.case, versions = blocks[e.block].versions, v = versions[main], asked = versions.every((x) => x.test === "reading" || x.test === "should-tell");
  // Where both lists have the same label it stands beside the name of the item, and otherwise over each reply.
  const tag = versions.length === 1 || (alike(c, versions) && versions.every((x) => !x.head.tag)) ? labelOf(c, v) : undefined;
  return (
    <>
      <header className="ev-item">
        <h3>{c.name}{tag && <> <Tag tone={v.label === CONDITION.fact || v.label === "fact" ? "fact" : v.tone === "ink" && set.tone === "ink" && /paid/.test(v.label) ? "paid" : v.tone}>{tag}</Tag></>}{many && <span className="ev-model">{v.model}</span>}</h3>
        {steps}
      </header>
      {!asked && set.by !== "alone" && <Said by={SAYS.customer} who="customer">{curly(c.request)}</Said>}
      <div className="ev-cols" data-n={versions.length} aria-live="polite">{versions.map((x, k) => <Column key={`${x.test}${x.model}${x.label}`} laid={laid} study={study} e={e} k={k} data={data} headed={versions.length > 1} />)}</div>
    </>
  );
}
