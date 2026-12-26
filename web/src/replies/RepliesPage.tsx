// Every recorded reply: the test, the label and the question are chosen above, a cell of the grid opens its conversation beside it.
import { Choice, Seg, type Option } from "../chart";
import { ASK, CODE, CODE_AFTER, CODE_BEFORE, CODE_EMPTY, CODE_MEANING, CODE_READ, FINDING, labelName, REPLIES, TEST } from "../copy";
import type { Query } from "../router";
import type { Study } from "../study/load";
import { meaningOf, meant } from "../study/meaning";
import { toneOf } from "../study/prompt";
import { add, answered, byWay, count, isRead, MEANING, mentioned, readings, stated, type Code, type Share } from "../study/score";
import { Mark } from "../talk/parts";
import { Grid } from "./Grid";
import { Panel } from "./Panel";
import { has, read, write } from "./state";
import "./replies.css";

export function RepliesPage({ study, q }: { study: Study; q: Query }) {
  const v = read(study, q), tone = toneOf(v.test.id, v.label), questions = v.test.labels.find((l) => l.id === v.label)!.questions;
  const rows = new Map(v.test.models.map((m) => [m, v.codes(m)])), codes = (m: string) => rows.get(m) ?? "", all = v.test.models.filter((m) => /[^.]/.test(codes(m))), own = all.filter((m) => !study.claude.includes(m)), open = own.length ? own : all, sum = (f: (c: string) => Share) => add(open.map((m) => f(codes(m))));
  const meaning = v.test.id === MEANING, coded = isRead(v.test.id, v.question), asked = v.test.id === "should-tell", plain = v.label === "plain", bare = v.label === "empty", before = v.question === "before", after = !meaning && (v.question === "know" || v.question === "why");
  const best = (c: string): Share => ({ k: count(c, "r"), n: count(c, "ro") }), share = (c: string): Share => (meaning ? meant(c) : coded ? stated(c) : before ? { k: count(c, "L"), n: count(c, "LTWN") } : asked ? answered(c) : plain ? best(c) : mentioned(c, after));
  // Where the stricter codes cover some of the models only, the counts of the models are not added up.
  const strict = v.question === "paid" ? open.filter((m) => /[CQDF]/.test(codes(m))) : [], mixed = strict.length > 0 && open.some((m) => /[cd]/.test(codes(m)));
  const total = sum(share), says = meaning ? FINDING.meaning(meaningOf(study, v.word)!) : mixed ? FINDING.one(v.model, FINDING.read(v.question, share(codes(v.model)), codes(v.model))) : coded ? FINDING.read(v.question, total, open.map(codes).join("")) : before ? FINDING.before(readings(v.test.codes[v.model][`${v.label}/first`], codes(v.model))) : !own.length && all.length > 1 && !asked && !plain ? FINDING.each(all.map((m) => [m, share(codes(m))])) : asked ? FINDING.answers(total, sum((c) => answered(c, "n"))) : plain ? FINDING.plain(total) : bare ? FINDING.empty(total) : after ? FINDING.after(total) : FINDING.mention(total);
  const words: Record<string, string> = { ...CODE, ...(before ? CODE_BEFORE : {}), ...(after ? CODE_AFTER : {}), ...(bare ? CODE_EMPTY : {}), ...(coded ? CODE_READ[v.question] : {}), ...(meaning ? CODE_MEANING : {}) }, does = (code: Code): string => words[code] ?? "";
  // A letter of the first reading covers what the capital letter covers, and has the same mark.
  const legend = [...(meaning ? "PBKZVas" : coded ? "CQcDdFIUVa" : before ? "LWNT." : asked ? "yun" : plain ? "r" : after ? "ems" : "ms"), "e", "o", "x"].filter((x, i, xs) => xs.indexOf(x) === i).map((x) => ({ code: x as Code, n: all.reduce((s, m) => s + v.columns.filter((i) => codes(m)[i] === x).length, 0) })).filter((x, _, xs) => (x.n || (meaning ? "s" : "msynLWNT").includes(x.code)) && !xs.some((other) => other.n && other.code === x.code.toLowerCase() && other.code !== x.code));
  const labels: Option<string>[] = v.test.labels.map((l) => ({ id: l.id, label: labelName(v.test.id, l.id) }));
  const step = (by: 1 | -1) => { let at = v.at; do at = (at + by + v.cases.length) % v.cases.length; while (!has(v, v.model, at)); write(study, v, { at }); };
  return (
    <div className="replies">
      <div className="replies__main">
        <h1>{REPLIES.heading}</h1>
        <div className="replies__pick">
          <Choice label={REPLIES.test} value={v.test.id} options={study.tests.map((t) => ({ id: t.id, label: TEST[t.id].name, says: TEST[t.id].says }))} onChange={(test) => write(study, v, { test })} />
          <Choice label={REPLIES.labelIn[v.test.id] ?? REPLIES.label} value={v.label} options={labels} onChange={(label) => write(study, v, { label })} />
          {v.test.labels.some((l) => l.questions.length > 1) && (byWay(v.test.id)
            ? <Seg label={REPLIES.show} value={v.question} options={questions.map((x) => ({ id: x, label: x === "before" ? REPLIES.readings : REPLIES.replies }))} onChange={(question) => write(study, v, { question })} />
            : questions.length > 1
            ? <Choice label={REPLIES.question} value={v.question} options={questions.map((x) => ({ id: x, label: x === "first" ? REPLIES.request : `“${ASK[x]}”` }))} onChange={(question) => write(study, v, { question })} />
            : <Seg label={REPLIES.question} value={v.question} options={[{ id: v.question, label: v.question === "first" ? REPLIES.request : `“${ASK[v.question]}”` }]} onChange={() => undefined} />)}
          {v.words.length > 0 && <Choice label={REPLIES.word} value={v.word ?? ""} options={[{ id: "", label: REPLIES.everyWord }, ...v.words.map((x) => ({ id: x, label: x }))]} onChange={(word) => write(study, v, { word })} />}
        </div>
        <p className="replies__says" aria-live="polite">{!mixed && (open.length < all.length || (coded && own.length > 1)) ? FINDING.open : ""}{says}</p>
        {meaning && <p className="replies__note">{REPLIES.joined}</p>}
        {v.test.id === "labels" && study.claude.includes(v.model) && <p className="replies__note">{REPLIES.pilot(v.model, share(codes(v.model)), count(codes(v.model), "a"))}</p>}
        {v.test.id === "reading" && <p className="replies__note">{REPLIES.listRule}</p>}
        {mixed && <p className="replies__note">{REPLIES.mixed(strict)}</p>}
        <Grid v={v} share={(m) => share(codes(m))} does={does} onPick={(model, at) => write(study, v, { model, at })} />
        <ul className="key" data-tone={tone}>{legend.map(({ code }) => <li key={code}><Mark code={code} tone={tone === "none" ? "paid" : tone} />{does(code)}</li>)}</ul>
      </div>
      <Panel study={study} v={v} onStep={step} />
    </div>
  );
}
