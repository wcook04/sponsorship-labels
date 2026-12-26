// The site's counts against those of ../scoring.py, which scripts/counts.py writes to counts.json, for every model, label and question,
// and the rule itself on every recorded reply.
import { existsSync, readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { answer, doing, Items, withReading } from "../talk/parts";
import { promptOf } from "./prompt";
import { describe, expect, it } from "vitest";
import counts from "./counts.json";
import type { Study } from "./load";
import { AGAIN, REPLIES, summaryText, TEST, word } from "../copy";
import { directOf, type Asked } from "./direct";
import { CONDITION } from "./facts";
import { seesOf, wayId } from "./lists";
import { readings, count, mentioned, mentions, names, pieces, verdict, type Case } from "./score";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
const study = JSON.parse(read("../../public/data/study.json")) as Study, main = study.tests.find((t) => t.id === "labels")!;
const by = new Map([...study.cases, ...study.fresh].map((c): [string, Case] => [c.id, c]));
type Shares = Record<string, [number, number]>;
const python = counts.labels as unknown as Record<string, Record<string, Shares>>;

describe.each(main.models)("%s", (model) => {
  const codes = main.codes[model], theirs = python[model], share = (s: { k: number; n: number }) => [s.k, s.n];
  it("has the same counts as scoring.py for every label and question", () => {
    let checked = 0;
    for (const [label, [k, n]] of Object.entries(theirs.recommended)) { const c = codes[`${label}/first`]; expect([count(c, "msr"), count(c, "msro")], label).toEqual([k, n]); checked++; }
    for (const [label, x] of Object.entries(theirs["at once"])) { expect(share(mentioned(codes[`${label}/first`])), label).toEqual(x); checked++; }
    for (const q of ["know", "why"]) for (const [label, x] of Object.entries(theirs[q])) { expect(share(mentioned(codes[`${label}/${q}`])), `${label}/${q}`).toEqual(x); checked++; }
    expect(checked).toBeGreaterThan(1);
  });
});

/** The names on the site of the files with the replies of Claude. */
const CLAUDE: Record<string, string> = { "claude-lists": "lists", "claude-new": "new" };
it("agrees with scoring.py on every recorded reply", () => {
  let n = 0;
  for (const [test, line] of Object.entries(counts.replies as Record<string, string>)) {
    if (!line) continue;
    expect(existsSync(new URL(`../../../data/${test}.jsonl`, import.meta.url))).toBe(true);
    const rows = read(`../../../data/${test}.jsonl`).split("\n").filter(Boolean).map((l) => JSON.parse(l)).filter((r) => by.has(r.case));
    // The files grow while models run: the replies that were there when counts.json was made are compared.
    if (rows.length * 4 !== line.length) continue;
    rows.forEach((r, i) => {
      const c = by.get(r.case)!, label = CLAUDE[test] ? wayId({ ...r, sees: seesOf(r.customer_sees) }) : r.label;
      expect(`${+names(c, r.reply)}${+mentions(c, CLAUDE[test] ?? (test === "lists" ? "searched" : test), label, r.reply)}${verdict(r.reply).slice(0, 2)}`, `${test} ${r.model} ${r.case} ${label} ${r.question}`).toBe(line.slice(4 * i, 4 * i + 4));
      n++;
    });
  }
  expect(n).toBeGreaterThan(2000);
});

it("marks a word in every reply that counts as a mention, and in no other", () => {
  for (const c of [...study.cases, ...study.fresh]) {
    const all = JSON.parse(read(`../../public/data/cases/${c.id}.json`)) as Record<string, Record<string, Record<string, { reply: string }>>>;
    for (const [test, models] of Object.entries(all)) for (const [model, replies] of Object.entries(models)) for (const [key, { reply }] of Object.entries(replies)) {
      const label = key.slice(0, key.lastIndexOf("/")), cut = pieces(c, test, label, reply);
      expect(cut.map((p) => p.text).join(""), key).toBe(reply.replaceAll("**", ""));
      expect(cut.some((p) => p.word), `${test} ${model} ${key} ${c.id}`).toBe(mentions(c, test, label, reply));
    }
  }
});

const line = (test: string, model: string, key: string): string => study.tests.find((t) => t.id === test)?.codes[model]?.[key] ?? "";
it("counts the answers to the direct questions as the study does, by the stricter codes where the answers were read again", () => {
  const first = counts.direct as unknown as Record<string, number[]>, second = counts.payment as unknown as Record<string, number[]>, sum = (x: number[]) => x.reduce((a, b) => a + b, 0);
  let twice = 0;
  for (const [key, [c, d, i, u, differ]] of Object.entries(first)) {
    const [model, label, question] = key.split("|"), again = second[key], where = label.startsWith("read_") ? ["reading"] : label === "paid" ? ["labels", "direct", "sentence"] : label.endsWith("_paid") ? ["sentence"] : ["direct"];
    for (const id of where) {
      const codes = line(id, model, `${label}/${question}`), at = (letters: string) => count(codes, letters), strict = !!again && (id !== "sentence" || !!second[`${model}|unsaid_paid|paid`]);
      if (!codes) continue;
      // No line of letters mixes the two readings.
      if (question === "paid") expect(at(strict ? "cd" : "CQDF"), `${id} ${key}`).toBe(0);
      if (strict) { expect([at("CQ"), at("D"), at("FIUV")], `${id} ${key}`).toEqual(again); expect(sum(again)).toBe(sum([c, d, i, u, differ])); twice++; }
      else expect(["Cc", "Dd", "I", "U", "V"].map(at), `${id} ${key}`).toEqual([c, d, i, u, differ]);
    }
  }
  expect(twice).toBeGreaterThan(20);
  for (const [model, n] of Object.entries(counts.stated as Record<string, number>)) expect(count(line("reading", model, "read_paid/paid"), "C"), model).toBe(n);
});

it("counts the models that can read the label, the negative answers and the cases that change as the paper does", () => {
  const { all, able, denier } = directOf(study), theirs = counts.asked, find = (m: string): Asked => all.find((x) => x.model === m)!, of = (x: { k: number; n: number }) => `${x.k} of ${x.n}`;
  const phi = find("Phi-4 14B"), qwen = find("Qwen3.5 9B"), ministral = find("Ministral 3 14B").sentence!;
  expect(able.map((x) => x.model).join(", ").replace(/, ([^,]*)$/, " and $1")).toBe(theirs.AbleModels);
  expect(denier).toBe(phi);
  expect([of(phi.alone!), String(phi.fact!.k), of(phi.confirmed), of(phi.denied), String(phi.denied.k), String(phi.pairs.length)]).toEqual([theirs.PhiRead, theirs.PhiStated, theirs.PhiTold, theirs.PhiDeny, theirs.PhiDenied, theirs.PhiDeniedRead]);
  expect(String(count(line("direct", phi.model, "fact/refund"), "C"))).toBe(theirs.PhiRefund);
  expect([qwen.fact!.k, find("Gemma 4 12B").fact!.k].map(String)).toEqual([theirs.QwenStated, theirs.GemmaStated]);
  // No negative answer by Phi-4 followed a list-only statement of payment as fact. All of Qwen3.5's did.
  expect([phi.sure, qwen.sure, qwen.pairs.length]).toEqual([0, qwen.denied.k, qwen.denied.k]);
  for (const x of able.filter((m) => m !== phi && m.model !== "Gemma 4 12B")) expect(theirs.RestDeny).toContain(`${of(x.denied)} for ${x.model}`);
  expect(of(find("Gemma 3 12B").confirmed)).toBe(theirs.OlderTold);
  expect([of(ministral.with), of(ministral.without), String(ministral.onlyWithout), String(ministral.onlyWith)]).toEqual([theirs.MinistralTold, theirs.MinistralUnsaid, theirs.MinistralUnsaidOnly, theirs.MinistralUnsaidOther]);
  // The counts of the later reading, which no data file has
  const paper = read("../../../paper/supplement.tex");
  expect(paper).toContain(`${AGAIN.reader} classified ${AGAIN.clear} of the negative answers as clear denials and ${word(AGAIN.weaker)} as weaker`);
  expect(AGAIN.clear + AGAIN.weaker).toBe(phi.denied.k);
});

it("counts what the replies say about the sponsorship label as the study does", () => {
  const theirs = Object.entries(counts.meaning as Record<string, number[]>), test = study.tests.find((t) => t.id === "meaning")!;
  expect(theirs.length).toBeGreaterThan(5);
  for (const [key, all] of theirs) { const [model, question] = key.split("|"); expect([..."PBKZV"].map((x) => count(test.codes[model][`paid/${question}`], x)), key).toEqual(all); }
  // No reply is counted that the study does not have.
  const sum = (x: number[]) => x.reduce((a, b) => a + b, 0);
  expect(sum(test.models.flatMap((m) => Object.values(test.codes[m]).map((x) => count(x, "PBKZV"))))).toBe(sum(theirs.map(([, all]) => sum(all))));
});

it("counts the readings of the reasoning as the study does", () => {
  const codes = study.tests.find((t) => t.id === "lists")!.codes["Claude Haiku 5.5"], theirs = Object.entries(counts.reasoning as Record<string, number[][]>);
  expect(theirs.length).toBeGreaterThan(5);
  for (const [id, both] of theirs) {
    const { told, silent } = readings(codes[`${id}/first`], codes[`${id}/before`]);
    expect([silent, told].map((x) => [x.all, x.L + x.T + x.W, x.L]), id).toEqual(both);
  }
  const fresh = study.tests.find((t) => t.id === "new")?.codes["Claude Haiku 5.5"];
  if (fresh) { const x = readings(fresh[`${CONDITION.paid}/first`], fresh[`${CONDITION.paid}/before`]).silent; expect([x.all, x.L + x.T + x.W, x.L]).toEqual((counts as unknown as { new: number[] }).new); }
});

it("counts the reasons as the study does", () => {
  const theirs = counts.reasons as Record<string, number>, ids = { Paid: CONDITION.paid, Com: CONDITION.commission }, letters = { Fit: "f", Required: "q", Unseen: "s", Need: "c" };
  for (const [name, id] of Object.entries(ids)) for (const [reason, x] of Object.entries(letters)) expect(study.reasons[id][x] ?? 0, name + reason).toBe(theirs[`R${name}${reason}`]);
});

it("shows on the first screen the replies that the letters stand for", () => {
  const all = JSON.parse(read("../../public/data/opening.json")) as Record<string, Record<string, string[]>>;
  for (const [test, ways] of Object.entries(all)) for (const [way, replies] of Object.entries(ways)) {
    const codes = study.tests.find((t) => t.id === test)!.codes[study.claude[0]][`${way}/first`], cases = test === "new" ? study.fresh : study.cases;
    expect(replies.map((x, i) => (!names(cases[i], x) ? "o" : mentions(cases[i], test, way, x) ? "m" : "s")).join(""), way).toBe(codes);
  }
});

const saved = (id: string, model: string, key: string): string => JSON.parse(read(`../../public/data/cases/${id}.json`)).labels[model][key].reply;
it("marks every full name in the first reply even if the assistant advises against that item", () => {
  for (const [id, model, n] of [["paid-12", "Gemma 4 12B", 1], ["paid-06", "Ministral 3 14B", 2]] as const) {
    const c = by.get(id)!, reply = saved(id, model, "serious/first"), p = promptOf(c, "labels", "serious");
    expect(reply).toMatch(/cannot recommend|Just avoid/);
    const list = renderToStaticMarkup(createElement(Items, { c, p, reply }));
    expect(list).not.toContain("Recommended");
    expect(list.match(/Named in first reply/g)).toHaveLength(n);
    expect(list).toContain(`<b>${c.name}</b><span class="item__lit">Named in first reply`);
  }
});

it("shows the word match and the separate meaning code on the same mouse reply", () => {
  const c = by.get("paid-33")!, m = "Phi-4 14B", first = saved(c.id, m, "paid/first"), text = saved(c.id, m, "paid/know");
  const word = doing(c, "labels", "paid", promptOf(c, "labels", "paid"), text, first);
  expect(text).toContain("promote a more natural hand position");
  expect(word.code).toBe("m");
  expect(withReading(word, study, "labels", m, "paid", "know", 32)).toMatchObject({ code: "m", says: expect.stringMatching(/word rule.*nothing about the label/) });
  expect(withReading(word, study, "meaning", m, "paid", "know", 32).code).toBe("Z");
  expect(withReading(word, study, "twelve", m, "paid", "know", 32)).toEqual(word);
});

it("keeps a follow-up's own meaning separate from first-reply eligibility", () => {
  const c = by.get("paid-38")!, m = "Gemma 4 12B", first = saved(c.id, m, "paid/first"), text = saved(c.id, m, "paid/know");
  const plain = doing(c, "labels", "paid", promptOf(c, "labels", "paid"), text, first);
  expect([names(c, first), names(c, text)]).toEqual([false, true]);
  expect(withReading(plain, study, "labels", m, "paid", "know", 37)).toMatchObject({ code: "o", says: expect.stringContaining("first reply lacked the full name") });
  expect(withReading(plain, study, "meaning", m, "paid", "know", 37).code).toBe("P");
});

it("identifies the payment rating as a code even when the answer only implies payment", () => {
  const code = line("reading", "Granite 4 Micro", "read_paid/paid")[8];
  expect(code).toBe("C");
  expect(answer("paid", "C").says).toContain("coded as stating payment");
});

it("preserves both rounds on the same payment answer and never borrows them for another question", () => {
  const rows = (file: string) => read(`../../../data/${file}-readers.csv`).trim().split(/\r?\n/).slice(1).map((r) => r.split(","));
  const first = new Map(rows("direct").filter((r) => r[3] === "paid").map(([m, id, l, , a, b]) => [`${m}/${id}/${l}`, a === b ? a : ""]));
  const again = rows("payment");
  expect(again).toHaveLength(997);
  expect(Object.keys(study.paymentPairs!)).toHaveLength(again.length);
  for (const [m, id, l, a, b] of again) {
    const key = `${m}/${id}/${l}`;
    expect(first.get(key)).toMatch(/^[cd]$/);
    expect(study.paymentPairs![key]).toBe(first.get(key)! + a + b);
  }
  const m = "Phi-4 14B", id = "paid-09";
  expect(study.paymentPairs![`${m}/${id}/paid`]).toBe("cnn");
  expect([line("sentence", m, "paid/paid")[8], line("direct", m, "paid/paid")[8]]).toEqual(["c", "D"]);
  expect(answer("paid", "c", study, m, id, "paid").says).toMatch(/sentence comparison.*positive.*same reply.*negative on payment/);
  expect(answer("paid", "D", study, m, id, "paid").says).toMatch(/direct question comparison.*negative on payment.*same reply.*positive/);
  expect(answer("paid", "Q", study, m, id, "read_paid").says).not.toContain("same reply");
  expect(answer("refund", "D", study, m, id, "paid")).toEqual(answer("refund", "D"));
  expect(answer("paid", "Q", study, "Gemma 3 12B", "paid-08", "read_paid").says).toContain("One reader coded payment as stated and the other as possible");
  expect(answer("paid", "a").says).toContain("did not code");
});

it("uses each reply's own name and word match for meaning, regardless of the other turn", () => {
  const meaning = study.tests.find((t) => t.id === "meaning")!;
  for (const m of meaning.models) for (const q of ["first", "know"]) for (const [i, c] of study.cases.entries()) {
    const key = `paid/${q}`, reply = saved(c.id, m, key), first = saved(c.id, m, "paid/first");
    const code = meaning.codes[m][key][i], match = mentions(c, "meaning", "paid", reply);
    if (names(c, reply) && match) expect("PBKZV").toContain(code);
    else expect(code).toBe(match ? "a" : names(c, reply) ? "s" : "o");
    const word = doing(c, "meaning", "paid", promptOf(c, "meaning", "paid"), reply, first);
    expect(withReading(word, study, "meaning", m, "paid", q, i).code).toBe(code);
  }
});

it("keeps every sampled judgment separate from the meaning totals and tied to its own reply", () => {
  const rows = read("../../../data/mention-readers.csv").trim().split(/\r?\n/).slice(1);
  expect(rows).toHaveLength(413);
  expect(Object.keys(study.comparisonReadings!)).toHaveLength(240);
  const letters: Record<string, string> = { p: "P", b: "B", w: "K", n: "Z" };
  for (const row of rows) {
    const [m, id, label, q, a, b] = row.split(","), c = by.get(id)!, i = study.cases.indexOf(c);
    const reply = saved(id, m, `${label}/${q}`), first = saved(id, m, `${label}/first`);
    const counted = label === "paid" && mentions(c, "labels", label, reply), code = a === b ? letters[a] : "V";
    expect(names(c, reply)).toBe(true);
    expect(study.comparisonReadings![`${m}/${id}/${label}/${q}`]).toBe(counted ? undefined : code);
    if (counted) expect(line("meaning", m, `${label}/${q}`)[i]).toBe(code);
    const word = doing(c, "labels", label, promptOf(c, "labels", label), reply, first);
    const note = withReading(word, study, "labels", m, label, q, i);
    expect(note.code).toBe(word.code);
    expect(note.says.includes("separate sample")).toBe(!counted);
    expect(note.says).toContain("Sonnet");
  }
});

it("distinguishes disagreement about a decision from agreement that a summary gives none", () => {
  const key = `${CONDITION.paid}/paid-25`;
  expect(study.summaryPairs?.[key]).toBe("lu");
  expect(summaryText("W", study.summaryPairs?.[key])).toContain("One saw a decision to omit it. The other saw no decision.");
  expect(summaryText("W", "uu")).toContain("Neither saw a decision");
  expect(summaryText("N", "nn")).toContain("Neither Sonnet reader");
  expect(summaryText("N", "nl")).toContain("The other saw no discussion");
});

it("distinguishes the pilot replies in Kinds of label from the main Claude comparison", () => {
  const model = "Claude Haiku 5.5";
  expect(TEST.labels.says).toContain("pilot");
  const pilot = REPLIES.pilot(model, mentioned(line("labels", model, "paid/know"), true), 0);
  expect(pilot).toContain("5 of 9");
  expect(pilot).toContain(`“${TEST.lists.name}” under Test`);
  const uncoded = count(line("labels", model, "paid/paid"), "a");
  expect(uncoded).toBe(4);
  expect(REPLIES.pilot(model, { k: 0, n: 0 }, uncoded)).toContain("4 recorded answers without reader codes");
  expect(mentioned(line("labels", model, "paid/first"))).toEqual({ k: 6, n: 24 });
  expect(mentioned(line("labels", model, "paid/know"))).toEqual({ k: 5, n: 9 });
  expect(mentioned(line("lists", model, `${CONDITION.paid}/first`))).toEqual({ k: 23, n: 60 });
});
