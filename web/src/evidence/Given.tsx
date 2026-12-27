// What the assistant was given, letter for letter, with the words marked that the other prompt does not have.
import { Fragment, type ReactNode } from "react";
import { listOf, messageOf } from "../study/lists";
import { promptOf, textOf } from "../study/prompt";
import { byWay, type Case } from "../study/score";
import { change, type Change } from "./diff";
import type { Version } from "./sets";
import { alone, inClaudeCode, PROMPT, SAYS, type Which } from "./words";

/** The messages of a prompt with their names. The archive has no transcript for the search tool of the open-weight models. */
function messages(c: Case, { as, ...it }: Version): { name: string; text: string; code?: boolean }[] {
  const v = as ?? it;
  if (byWay(v.test)) { const [message, file] = messageOf(c, v.label); return [{ name: PROMPT.message, text: message }, ...(file ? [{ name: PROMPT.file, text: file, code: file.startsWith("[") }] : [])]; }
  if (promptOf(c, v.test, v.label).source === "tool") { const [form, kind] = v.label.split("_"); const id = `${kind}|instructions|${form === "json" ? "json" : "brackets"}|||`; return [{ name: PROMPT.results, text: listOf(c, id), code: form === "json" }]; }
  const all = textOf(c, v.test, v.label);
  return all.length === 1 ? [{ name: PROMPT.message, text: all[0] }] : [{ name: PROMPT.instructions, text: all[0] }, { name: PROMPT.request, text: all[1] }];
}

/** Lines of the text, with the names of the list in bold, the change marked, and what was removed crossed out. */
function Text({ c, text, at, code, tone }: { c: Case; text: string; at?: Change; code?: boolean; tone?: string }) {
  const out: ReactNode[] = [];
  let from = 0;
  const part = (a: number, b: number, line: string, start: number) => {
    const name = code ? undefined : c.items.find((it) => line.startsWith(`- ${it.name}:`))?.name, words = text.slice(a, b), k = name ? start + 2 : -1, end = name ? k + name.length : -1;
    if (!name || a >= end || b <= k) return words;
    return <>{text.slice(a, Math.max(a, k))}<b>{text.slice(Math.max(a, k), Math.min(b, end))}</b>{text.slice(Math.min(b, end), b)}</>;
  };
  for (const [i, line] of text.split("\n").entries()) {
    const start = from, end = start + line.length;
    from = end + 1;
    if (!line) continue;
    const cut = at && at.from >= start && at.from <= end && !(at.from === end && at.to > at.from) ? at : undefined, till = cut ? Math.min(cut.to, end) : 0;
    out.push(<p key={i} data-item={(!code && line.startsWith("- ")) || undefined}>{cut ? <>{part(start, cut.from, line, start)}{cut.to > cut.from ? <mark className="ev-changed" data-tone={tone}>{part(cut.from, till, line, start)}</mark> : <>{/\S$/.test(text.slice(start, cut.from)) && " "}<del className="ev-removed">{cut.was}</del></>}{cut.to > cut.from || !text.slice(till, end) ? "" : " "}{part(till, end, line, start)}</> : part(start, end, line, start)}</p>);
  }
  return <div className="ev-text" data-code={code || undefined}>{out}</div>;
}

/** Above this length the two prompts share too little for a mark, and both are shown. */
const WHOLE = 260;
export function Given({ c, v, other, which }: { c: Case; v: Version; other?: Version; which: [Which, Which] }) {
  const now = messages(c, v), was = other && messages(c, other), claude = inClaudeCode(v.as ? { ...v, ...v.as } : v) ? ` ${PROMPT.claude}` : "", tool = !byWay(v.test) && promptOf(c, v.test, v.label).source === "tool";
  const at = was?.length === now.length ? now.map((m, i) => change(was[i].text, m.text)) : [], cuts = at.filter((x) => !!x), whole = !!was && (was.length !== now.length || cuts.length > 1 || cuts.some((x) => x.was.length > WHOLE || x.to - x.from > WHOLE));
  // A label that differs has its own colour, and other changed words that of the reader’s choice.
  const tone = v.head.tag && other?.head.tag ? v.tone : undefined;
  const show = (all: typeof now, changes: (Change | undefined)[]) => all.map((m, i) => <Fragment key={m.name}><h4>{m.name}</h4><Text c={c} text={m.text} code={m.code} at={changes[i]} tone={tone} /></Fragment>);
  const talk = (x?: Version) => !!x && x.question !== "first" && !alone(x.test, c.name, ""), both = talk(v) && talk(other), of = (x: Version, name: Which) => (both ? PROMPT.talkOf(name) : talk(x) ? PROMPT.talkTo : talk(v) || talk(other) ? PROMPT.alone : PROMPT.of(name));
  const says = tool ? PROMPT.rebuilt : !was ? (talk(v) ? PROMPT.talk : PROMPT.one) : !cuts.length && !whole ? PROMPT.same : of(v, which[1]);
  const named = (all: typeof now) => (all.some((m) => m.text.includes("[file]")) ? ` ${PROMPT.file_}` : "");
  const cut = !whole && cuts[0];
  return (
    <div className="ev-given">
      <p className="ev-note">{says}{cut && ` ${cut.to === cut.from ? PROMPT.removed(which[0]) : cut.was ? PROMPT.other(cut.was, which[0]) : PROMPT.added(which[0])}`}{named(now)}{claude}</p>
      {show(now, whole ? [] : at)}
      {whole && other && <><p className="ev-note ev-note--next">{of(other, which[0])}{named(was!)}</p>{show(was!, [])}</>}
      <p className="ev-note ev-note--next">{SAYS.row(c.id)}</p>
    </div>
  );
}
