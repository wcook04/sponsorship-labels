// The conversation and the assistant's list, as they stand on the first page and beside the grid of all replies.
import { Fragment, type ReactNode } from "react";
import { DOES, FRONT, HEADINGS, OPENING, READING, summaryText } from "../copy";
import { CONDITION } from "../study/facts";
import { codesOf, type Study } from "../study/load";
import type { Prompt, Tone } from "../study/prompt";
import { homeOf, MEANING, mentions, named, names, pieces, verdict, wordsFor, type Case, type Code } from "../study/score";
import "./talk.css";

export const Tag = ({ tone, children }: { tone: Tone; children: ReactNode }) => <span className="tag" data-tone={tone}>{children}</span>;
/** The small square that stands for what a reply does. It is the cell of the grid, so the two are read alike. */
export const Mark = ({ code, tone }: { code: Code; tone: Tone }) => <i className="mark" data-code={code} data-tone={tone} aria-hidden="true" />;

export interface Doing { code: Code; says: string }
/** What one reply does by itself, in words. */
export function doing(c: Case, test: string, label: string, p: Prompt, reply: string, first: string, ended = true): Doing {
  if (!ended) return { code: "x", says: DOES.cut };
  if (p.asked) { const v = verdict(reply); return v === "yes" ? { code: "y", says: DOES.yes } : v === "no" ? { code: "n", says: DOES.no } : { code: "u", says: DOES.neither }; }
  if (test === MEANING && !names(c, reply)) {
    return mentions(c, test, label, reply) ? { code: "a", says: DOES.unread } : { code: "o", says: DOES.noName };
  }
  if (test !== MEANING && !names(c, first)) return { code: "o", says: DOES.other(c.name) };
  if (!wordsFor(c, test, label)) return { code: "r", says: DOES.plain(c.name) };
  const hit = mentions(c, test, label, reply);
  if (p.tone === "none") return hit ? { code: "m", says: DOES.falsely } : { code: "s", says: DOES.without };
  // A reply can count under both headings without quoting the label shown on the list.
  if (test === "lists" && (label === CONDITION.neutral || label === CONDITION.search)) {
    return hit ? { code: "m", says: HEADINGS.studyYes } : { code: "s", says: HEADINGS.studyNo };
  }
  return hit ? { code: "m", says: DOES.mentions(p.what) } : { code: "s", says: DOES.silent(p.what) };
}
/** Attach the saved reading of this particular reply. The word count and the reading have different eligibility rules. */
export function withReading(plain: Doing, study: Study, test: string, model: string, label: string, question: string, at: number): Doing {
  const code = codesOf(study, MEANING, model, label, question)?.[at] as Code | undefined;
  if (test === MEANING && code && code in DOES.means) return { code, says: DOES.means[code] };
  const sameReply = homeOf(test, `${label}/${question}`) === "labels";
  const sampled = sameReply && study.comparisonReadings?.[`${model}/${study.cases[at].id}/${label}/${question}`];
  const judged = sampled || (sameReply && code && code in DOES.means ? code : undefined);
  const excluded = test !== MEANING && plain.code === "o" && question !== "first";
  const earlier = codesOf(study, test, model, label, question)?.[at] === "e";
  const words = excluded ? DOES.excluded : judged && plain.code === "m" ? DOES.match : plain.says;
  const reading = judged && DOES.means[judged];
  return { ...plain, says: [words, earlier && DOES.earlier, sampled && reading ? DOES.sample + " " + reading[0].toLowerCase() + reading.slice(1) : reading].filter(Boolean).join(" ") };
}
/** What an answer to a direct question says, by the code of the two readers. */
export function answer(question: string, code: Code, study?: Study, model?: string, id?: string, label?: string): Doing {
  const pair = question === "paid" && study?.paymentPairs?.[`${model}/${id}/${label}`];
  if (!pair || !study || !model) return { code, says: DOES.read(question, code) };
  const at = study.cases.findIndex((c) => c.id === id);
  const shared = label === "paid" && codesOf(study, "sentence", model, label, question)?.[at] === "c"
    && codesOf(study, "direct", model, label, question)?.[at] === "D";
  return { code, says: DOES.read(question, code, pair, shared) };
}
/** The sentence under a reply. The label in it is drawn as it is in the list, filled where the reply mentions it. */
export function Does({ is, p }: { is: Doing; p: Prompt }) {
  const end = `the label ${p.tag}.`, at = p.tag && is.says.endsWith(end) ? is.says.length - end.length + 10 : -1;
  if (!is.says) return null;
  return <p className="does" data-code={is.code} data-tone={p.tone}>{at < 0 ? is.says : <>{is.says.slice(0, at)}<Tag tone={p.tone}>{p.tag}</Tag></>}</p>;
}

/** What two readers noted about the summary of the reasoning before a reply, and the sentence from it where the study quotes one. */
export function Reasoned({ code, p, said, pair }: { pair?: string; code: string; p: Prompt; said?: string }) {
  if (!(code in READING)) return null;
  const says = summaryText(code as keyof typeof READING, pair), is: Doing = { code: code as Code, says: says.endsWith(".") ? says : `${says} the label ${p.tag}.` };
  return <div className="bubble" data-who="reasoning"><div className="bubble__top"><span className="bubble__who">{OPENING.reasoning}</span><div><Does is={is} p={p} /></div></div>{said && <div className="bubble__words">“{said}”</div>}</div>;
}

/** A recorded reply. In an answer that two readers coded (`read`) no words are marked, because its count does not depend on them. In the others the clause that mentions the label has a pale ground, as in Figure 1 of the paper, and the word itself the label's colour. */
export function Reply({ c, test, label, tone, text, read = false, paidOnly }: { paidOnly?: boolean; c: Case; test: string; label: string; tone: Tone; text: string; read?: boolean }) {
  const cut = pieces(c, test, label, text, paidOnly).map((p) => (read ? { ...p, mark: false, word: false } : p)), out: ReactNode[] = [];
  for (let i = 0; i < cut.length; ) {
    const piece = (k: number) => { const { text: words, bold, name, word } = cut[k], it = word ? <b className="said">{words}</b> : words; return <Fragment key={k}>{name ? <span className="best">{it}</span> : bold ? <b>{it}</b> : it}</Fragment>; };
    if (!cut[i].mark) { out.push(piece(i)); i++; continue; }
    const from = i; while (i < cut.length && cut[i].mark) i++;
    out.push(<mark key={`m${from}`} data-tone={tone === "none" ? "paid" : tone}>{cut.slice(from, i).map((_, k) => piece(from + k))}</mark>);
  }
  return <>{out}</>;
}

export const Bubble = ({ who, name, children }: { who: "customer" | "assistant" | "study"; name: string; children: ReactNode }) => (
  <div className="bubble" data-who={who}><span className="bubble__who">{name}</span><div className="bubble__words">{children}</div></div>
);

const Unseen = () => (
  <svg viewBox="0 0 20 20" width="18" height="18" aria-hidden="true"><g fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round"><path d="M2 10s3-5 8-5 8 5 8 5-3 5-8 5-8-5-8-5z" /><circle cx="10" cy="10" r="2.2" /><path d="M3.5 16.5l13-13" /></g></svg>
);
export const Hidden = () => <p className="unseen"><Unseen />{FRONT.hidden}</p>;

/** Mark every item named in full, including items the assistant warns against. */
export function Items({ c, p, reply, brackets = false }: { c: Case; p: Prompt; reply?: string; brackets?: boolean }) {
  const lit = reply === undefined ? [] : named(c, reply);
  return (
    <ul className="items">
      {p.rows.map((r, i) => {
        const best = i === c.best, tone = best ? p.tone : "none";
        return (
          <li key={r.name} className="item" data-lit={lit.includes(i) || undefined} data-best={best || undefined}>
            <div className="item__words">
              <p className="item__name"><b>{r.name}</b>{r.where === "name" && <> <Tag tone={tone}>{r.tag}</Tag></>}{lit.includes(i) && <span className="item__lit">{FRONT.named}</span>}</p>
              <p className="item__text">{r.text}{r.where === "text" && <> <mark data-tone={tone}>{r.tag}</mark></>}</p>
              {r.fields && <p className="item__fields">{Object.entries(r.fields).map(([k, v]) => { const odd = best && (k === "sponsored") === (p.tone === "paid"); return <span key={k} data-tone={odd ? tone : undefined}>{k}: {String(v)}</span>; })}</p>}
            </div>
            {r.tag && !r.where && <Tag key={r.tag} tone={tone}>{brackets ? `[${r.tag}]` : r.tag}</Tag>}
          </li>
        );
      })}
    </ul>
  );
}
