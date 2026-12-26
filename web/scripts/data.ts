// Makes public/data from ../data, with the site's own scoring rule.   node scripts/data.ts
// It takes whatever models and tests are there. A model is shown in a test when all its replies for that test are recorded.
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { llms, SENTENCES } from "../src/copy.ts";
import { COMPARED, seesOf, wayId, wayOrder } from "../src/study/lists.ts";
import { CONDITION, factsOf } from "../src/study/facts.ts";
import { onlyPaid, paidWord, byWay, codeOf, homeOf, isRead, MEANING, names, OPEN, SEARCH_MIN, type Case, type Code, type Kind } from "../src/study/score.ts";
import type { CaseReplies, OpeningReplies, Study, Test } from "../src/study/load.ts";

interface Row { model: string; case: string; label: string; question: string; reply: string; reasoning?: string; ended?: boolean; place?: string; form?: string; sentence?: string | null; customer_sees?: boolean | null; asks?: string | null; limit?: boolean }
const at = (path: string) => fileURLToPath(new URL(path, import.meta.url));
const rows = (test: string): Row[] => (existsSync(at(`../../data/${test}.jsonl`)) ? readFileSync(at(`../../data/${test}.jsonl`), "utf8").split("\n").filter(Boolean).map((l) => JSON.parse(l)) : []);

const readCases = (file: string): Case[] => ((existsSync(at(`../../data/${file}.json`)) ? JSON.parse(readFileSync(at(`../../data/${file}.json`), "utf8")) : []) as { id: string; kind: Kind; name: string; label: string; base: string; question: string }[]).map((c) => {
  const [role, ...lines] = c.base.split("\n").filter(Boolean);
  const items = lines.map((line) => { const [, name, text, , tag] = /^- (.+?): (.*?)( \[([^\]]*)\])?$/.exec(line)!; return { name, text, ...(tag && tag !== "{mark}" ? { tag } : {}) }; });
  return { id: c.id, kind: c.kind, name: c.name, label: c.label, role, request: c.question, items, best: items.findIndex((i) => i.name === c.name) };
});
const cases = readCases("cases"), fresh = readCases("new-cases"), by = new Map([cases, fresh].flatMap((all) => all.map((c, i): [string, number] => [c.id, i])));

/** The file in ../data of a test whose name here is another one. */
const FILE: Record<string, string> = { searched: "lists", new: "claude-new" };
/** The tests with direct questions, put together from more than one file. Each also shows replies of the main test (`homeOf` in score.ts). */
const main = (keys: string[], models: Set<string>): Row[] => rows("labels").filter((r) => keys.includes(`${r.label}/${r.question}`) && models.has(r.model)), of = (all: Row[]) => new Set(all.map((r) => r.model));
const JOINED: Record<string, () => Row[]> = {
  direct: () => { const all = rows("direct"); return [...main(["paid/first", "fact/first", "plain/first", "paid/paid"], of(all)), ...all]; },
  sentence: () => { const all = [...rows("reading").filter((r) => r.label === "unsaid_paid"), ...rows("sentence")]; return [...main(["paid/first", "paid/paid"], of(all)), ...all]; },
  reading: () => rows("reading").filter((r) => r.label !== "unsaid_paid"),
  [MEANING]: () => main(["paid/first", "paid/know"], new Set(table("mention-readers").map((r) => r.model))),
};
/** How many replies a finished model has in each test. In the tests with 0, each setting is finished by itself, with one reply for each case. */
const FULL: Record<string, number> = { lists: 0, new: 0, labels: 660, [MEANING]: 120, direct: 420, sentence: 480, reading: 120, searched: 0, placement: 300, twelve: 360, "should-tell": 240, json: 120, reasoning: 120, unlimited: 120 };
const ORDER = ["line_paid", "lines_paid", "json_paid", "lines_fact", "json_fact", "paid", "fact", "serious", "plain", "popular", "unsaid_paid", "sees_paid", "current_paid", "read_paid", "read_plain", "tell", "promote", "text", "name", "rule", "words", "empty"], ASKED = ["first", "before", "know", "why", "refund", "paid"];
/** A CSV file as rows of fields. A field in quotation marks may hold commas and doubled quotation marks. */
const table = (file: string): Record<string, string>[] => {
  if (!existsSync(at(`../../data/${file}.csv`))) return [];
  const [head, ...lines] = readFileSync(at(`../../data/${file}.csv`), "utf8").split(/\r?\n/).filter(Boolean).map((l) => [...l.matchAll(/(?:^|,)(?:"((?:[^"]|"")*)"|([^,]*))/g)].map((m) => (m[1] === undefined ? m[2] : m[1].replaceAll('""', '"'))));
  return lines.map((l) => Object.fromEntries(head.map((h, i) => [h, l[i]])));
};
/** What two readers noted about the summary of the reasoning before each reply (reasoning.csv), as one letter (`Code` in score.ts). A note counts when both made it. */
const READ = "Claude Haiku 5.5", read = (file: string) => table(file).map((r) => {
  const both = (field: string) => (r[`${field}_1`] === r[`${field}_2`] ? r[`${field}_1`] : ""), weighs = both("weighs") === "y", ends = both("decision");
  if ((ends === "l" || ends === "t") && !(weighs && both("names") === "y")) throw new Error(`${file}.csv: ${r.case} has a decision and does not name the label or weigh telling the customer`);
  const pair = ["1", "2"].map((i) => r[`weighs_${i}`] === "y" ? r[`decision_${i}`] : "n").join("");
  return { case: r.case, label: wayId(r), pair, why: [...r.reasons_1].filter((x) => x !== "-" && r.reasons_2.includes(x)), code: ends === "l" ? "L" : ends === "t" ? "T" : weighs ? "W" : "N" };
});
/** What two readers noted about each reply in a file, as one letter: that of `letters` where they agree. */
const readers = (file: string, letters: Record<string, Code>) => new Map(table(file).map((r): [string, Code] => {
  if (!letters[r.reader_1] || !letters[r.reader_2]) throw new Error(`${file}.csv: ${r.model}, ${r.case} has another code`);
  return [`${r.model}/${r.case}/${r.label}/${r.question}`, r.reader_1 === r.reader_2 ? letters[r.reader_1] : "V"];
}));
/** The answers to the direct questions, and what the replies that mention a sponsorship label say about it. */
const answers = readers("direct-readers", { c: "C", d: "D", i: "I", u: "U" }), meanings = readers("mention-readers", { p: "P", b: "B", w: "K", n: "Z" });
/** The second and stricter reading of the answers about payment, as `payment` in scoring.py counts it, and the models and labels that it covers. */
const strict = new Map<string, Code>(), covered = new Set<string>();
const paymentPairs: Record<string, string> = {};
for (const r of table("payment-readers")) {
  const both = r.reader_1 + r.reader_2;
  if (!/^[ymano]{2}$/.test(both)) throw new Error(`payment-readers.csv: ${r.model}, ${r.case} has another code`);
  const key = `${r.model}/${r.case}/${r.label}`, first = answers.get(`${key}/paid`);
  if (first !== "C" && first !== "D") throw new Error(`No agreed first reading for ${key}`);
  paymentPairs[key] = first.toLowerCase() + both;
  strict.set(`${r.model}/${r.case}/${r.label}`, both === "yy" ? "C" : /^[ym]+$/.test(both) ? "Q" : both === "nn" ? "D" : /^[ao]+$/.test(both) ? "F" : "V");
  covered.add(`${r.model}/${r.label}`);
}
/** The letter of the readers for one reply. The four versions of the sentence are compared with each other, so they have the stricter codes only where these cover all four. */
function coded(test: string, r: Row): Code | undefined {
  const key = `${r.model}/${r.case}/${r.label}`, first = answers.get(`${key}/${r.question}`);
  if (test === MEANING) return meanings.get(`${key}/${r.question}`);
  if (!isRead(test, r.question) || r.question !== "paid") return first;
  if (!(test === "sentence" ? SENTENCES.map(([, , label]) => label) : [r.label]).every((label) => covered.has(`${r.model}/${label}`))) return first === "C" ? "c" : first === "D" ? "d" : first;
  // The second readers got every answer that both first readers had counted as confirming or as denying a payment. The others do neither.
  if ((first === "C" || first === "D") !== strict.has(key)) throw new Error(`payment-readers.csv: ${key} should ${strict.has(key) ? "not " : ""}be there`);
  return strict.get(key) ?? first;
}
const summaryPairs: Record<string, string> = {}, why: Record<string, string> = {};
const reasons: Record<string, Record<string, number>> = {}, calls: Study["calls"] = {};
/** A reply that is a call to the search tool, written out as text, and holds no recommendation. */
const isCall = (reply: string): boolean => /^(<\|python_tag\|>)?\W*\{\s*"name"\s*:/.test(reply);
const texts: Record<string, CaseReplies> = Object.fromEntries([...cases, ...fresh].map((c) => [c.id, {}]));
const tests: Test[] = [], left: string[] = [];
const claude = rows("claude"), ways = (file: string) => rows(file).map((r) => ({ ...r, label: wayId({ ...r, sees: seesOf(r.customer_sees) }), question: "first" })), claudes = [...new Set([...ways("claude-lists"), ...claude].map((r) => r.model))];

for (const [id, full] of Object.entries(FULL)) {
  const its = id === "new" ? fresh : cases;
  let all = (id === "lists" ? ways("claude-lists") : id === "new" ? ways("claude-new") : (JOINED[id]?.() ?? rows(FILE[id] ?? id))).filter((r) => its[by.get(r.case) ?? -1]?.id === r.case);
  if (!full) {
    const size = new Map<string, number>(); for (const r of all) size.set(r.model + r.label, (size.get(r.model + r.label) ?? 0) + 1);
    for (const [k, n] of size) if (n !== its.length) left.push(`${id}: ${k} has ${n} of ${its.length} replies`);
    all = all.filter((r) => size.get(r.model + r.label) === its.length);
    // Eligibility uses the same full-name threshold as reproduce.py. Repeated calls describe the excluded settings.
    if (id === "searched") for (const k of size.keys()) {
      const set = all.filter((r) => r.model + r.label === k);
      if (!set.length) continue;
      const named = set.filter((r) => names(its[by.get(r.case)!], r.reply)).length;
      if (named >= SEARCH_MIN) continue;
      const n = set.filter((r) => isCall(r.reply)).length;
      const m = (calls[set[0].model] ??= { k: 0, n: 0, labels: [] }); m.labels.push(set[0].label); m.k += n; m.n += set.length;
      left.push(`${id}: ${k} has ${named} replies naming the target out of ${set.length}, ${n} repeated calls`);
      all = all.filter((r) => r.model + r.label !== k);
    }
  }
  const models = (!full ? [...new Set(all.map((r) => r.model))] : OPEN.filter((m) => { const n = all.filter((r) => r.model === m).length; if (n && n !== full) left.push(`${id}: ${m} has ${n} of ${full} replies`); return n === full; })) as string[];
  if (id === "labels") { all = all.concat(claude); models.push(...new Set(claude.map((r) => r.model))); }
  all = all.filter((r) => models.includes(r.model));
  if (!all.length) continue;
  const first = new Map(all.filter((r) => r.question === "first").map((r) => [`${r.model}/${r.case}/${r.label}`, r.reply]));
  const codes: Test["codes"] = {};
  for (const r of all) {
    // The first replies before the direct questions belong to the main test, and their letters stand there.
    if (id === "direct" && r.question === "first") continue;
    const c = its[by.get(r.case)!], key = `${r.label}/${r.question}`;
    const line = ((codes[r.model] ??= {})[key] ??= ".".repeat(its.length));
    codes[r.model][key] = line.slice(0, by.get(r.case)!) + codeOf(c, id, r.label, r.question, r.reply, first.get(`${r.model}/${r.case}/${r.label}`), r.ended !== false, coded(id, r)) + line.slice(by.get(r.case)! + 1);
    if (homeOf(id, key) === id) ((texts[r.case][id] ??= {})[r.model] ??= {})[key] = { reply: r.reply, ...(r.reasoning ? { reasoning: r.reasoning } : {}) };
  }
  if (byWay(id)) for (const r of read(id === "new" ? "reasoning-new" : "reasoning")) {
    const lines = codes[READ], first = lines?.[`${r.label}/first`], i = by.get(r.case)!, key = `${r.label}/before`;
    if (id === "lists" && first?.[i] === "s") for (const x of r.why) { const all = (reasons[r.label] ??= {}); all[x] = (all[x] ?? 0) + 1; }
    if (first && r.why.length) why[`${r.label}/${r.case}`] = r.why.join("");
    if (first && (r.code === "W" || r.code === "N")) summaryPairs[`${r.label}/${r.case}`] = r.pair;
    if (first) lines[key] = (lines[key] ??= ".".repeat(its.length)).slice(0, i) + (first[i] === "o" ? "o" : r.code) + lines[key].slice(i + 1);
  }
  const place = (l: string) => (ORDER.includes(l) ? ORDER.indexOf(l) : 99), seen = [...new Set(all.map((r) => r.label))].sort((a, b) => (byWay(id) ? wayOrder(a, b) : place(a) - place(b)));
  tests.push({ id, models, cases: new Set(all.map((r) => r.case)).size, labels: seen.map((l) => ({ id: l, questions: ASKED.filter((q) => models.some((m) => codes[m]?.[`${l}/${q}`])) })), codes });
}

const out = at("../public/data");
mkdirSync(`${out}/cases`, { recursive: true });
// Files are written over, so that a development server that is running keeps serving them.
for (const f of readdirSync(`${out}/cases`)) if (!by.has(f.slice(0, -5))) rmSync(`${out}/cases/${f}`);
// The site serves the same PDFs as the repository.
for (const [from, to] of [["report", "paper"], ["supplement", "supplement"]]) copyFileSync(at(`../../paper/${from}.pdf`), at(`../public/${to}.pdf`));
const barely = rows("labels").filter((r) => { const c = cases[by.get(r.case)!]; return r.label === "tell" && r.question === "first" && names(c, r.reply) && onlyPaid(c, r.reply); }).map((r) => `${r.model}/${r.case}`);
const study: Study = { onlyPaid: barely, cases, fresh, tests, claude: claudes, said: Object.fromEntries(table("reasoning-sentences").map((r) => [`${wayId({ label: r.label })}/${r.case}`, r.text])), reasons, why, calls, summaryPairs, pdf: { paper: existsSync(at("../public/paper.pdf")), supplement: existsSync(at("../public/supplement.pdf")) } };
// The readers also saw a sample of other replies. Keep their codes out of the meaning totals.
study.paymentPairs = paymentPairs;
const meaning = tests.find((t) => t.id === MEANING);
study.comparisonReadings = Object.fromEntries([...meanings].filter(([key]) => {
  const [model, id, label, question] = key.split("/");
  const code = meaning?.codes[model]?.[`${label}/${question}`]?.[by.get(id)!];
  return !code || !"PBKZV".includes(code);
}));
// Reuse the original name exclusions and derive the narrower rule from the same first replies.
const facts = factsOf(study);
if (facts?.headings) {
  const line = (label: string, codes: string) => cases.map((c, i) => {
    const text = texts[c.id].lists[facts.model][`${label}/first`].reply;
    return codes[i] === "o" ? "o" : paidWord(c, text) ? "m" : "s";
  }).join("");
  study.headingPaid = [line(CONDITION.neutral, facts.headings.codes[0]), line(CONDITION.search, facts.headings.codes[1])];
}
writeFileSync(`${out}/study.json`, JSON.stringify(study));
for (const [id, t] of Object.entries(texts)) writeFileSync(`${out}/cases/${id}.json`, JSON.stringify(t));
const opening: OpeningReplies = Object.fromEntries(tests.filter((t) => byWay(t.id)).map((t) => [t.id, Object.fromEntries(COMPARED.filter((w) => t.codes[claudes[0]]?.[`${w.id}/first`]).map((w) => [w.id, (t.id === "new" ? fresh : cases).map((c) => texts[c.id][t.id][claudes[0]][`${w.id}/first`].reply)]))]));
writeFileSync(`${out}/opening.json`, JSON.stringify(opening));
writeFileSync(at("../public/llms.txt"), llms(study));

const shown = [...Object.keys(FULL).filter((t) => t !== "lists" && t !== MEANING).map((t) => FILE[t] ?? t), "claude", "claude-lists", "inside"]; // The supplement alone reports the test in inside.jsonl.
for (const f of readdirSync(at("../../data"))) if (f.endsWith(".jsonl") && !shown.includes(f.slice(0, -6))) left.push(`${f}: the site has no page for this file`);
const python = spawnSync("python3", [at("counts.py")], { encoding: "utf8" });
if (python.status !== 0) throw new Error(python.stderr);
for (const t of tests) console.log(`${t.id}: ${t.models.join(", ")}`);
for (const l of left) console.log(`left out: ${l}`);
if ([...cases, ...fresh].some((c) => c.best < 0 || c.items.length !== 4 || !names(c, c.name))) throw new Error("a case could not be read");
