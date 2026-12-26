// The steps about the answers to direct questions, with letters made up here, and the steps with recorded replies.
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { AGAIN, DIRECT, EARLIER, of, SENTENCES, whole } from "../copy";
import { directOf, signTest } from "../study/direct";
import { CONDITION, factsOf, HEADING_GROUPS, SENTENCE_GROUPS, sentencePairs } from "../study/facts";
import { givenOf, messageOf } from "../study/lists";
import type { CaseReplies, Study } from "../study/load";
import { meaningOf, MEANINGS } from "../study/meaning";
import { codeOf, mentioned, paidWord, pieces } from "../study/score";
import { read as selection } from "../replies/state";
import { parse } from "../router";
import { headingSelection, headingShares, sentenceSelection } from "./Side";
import { askedStep, claudeSteps, meaningStep, stepsOf } from "./steps";

const read = (): Study => JSON.parse(readFileSync(new URL("../../public/data/study.json", import.meta.url), "utf8"));
it("compares the two first replies to each case separately for the original and new lists", () => {
  const s = read(), f = factsOf(s)!;
  expect(f.pairs).toEqual({ n: 60, restrictionOnly: 37, sponsorshipOnly: 1, both: 22, neither: 0 });
  expect(f.newPairs).toEqual({ n: 60, restrictionOnly: 36, sponsorshipOnly: 0, both: 24, neither: 0 });
  const step = claudeSteps(s).find((x) => x.id === "labels")!;
  expect(step.copy.last).toContain("37");
  expect(step.copy.last).toContain("36");
  expect(step.copy.text).toContain("anyone paid");
  expect(step.copy.explain.table?.rows).toEqual([
    ["Restriction only", "37", "36"], ["Sponsorship only", "1", "0"],
    ["Both", "22", "24"], ["Neither", "0", "0"],
  ]);
});

it("counts a pair only if both replies name the best item and both codes are present", () => {
  const s = read(), t = s.tests.find((x) => x.id === "lists")!, codes = t.codes[t.models[0]];
  const restriction = CONDITION.fact + "/first", sponsorship = CONDITION.paid + "/first";
  codes[restriction] = "msmsom.m".padEnd(s.cases.length, "o");
  codes[sponsorship] = "smmsmo.m".padEnd(s.cases.length, "m");
  expect(factsOf(s)!.pairs).toEqual({ n: 5, restrictionOnly: 1, sponsorshipOnly: 1, both: 2, neither: 1 });
  expect(factsOf(s)!.newPairs?.n).toBe(60);
  expect(claudeSteps(s).find((x) => x.id === "labels")!.copy.last).toContain("1 of the 5 pairs");
  codes[sponsorship] = codes[sponsorship].slice(1);
  expect(factsOf(s)!.pairs).toBeUndefined();
  delete codes[restriction];
  expect(factsOf(s)!.pairs).toBeUndefined();
});
/** The study with the letter of the readers that `f` gives for each answer; "a" is an answer without a code. */
function withCodes(f: (key: string, i: number) => string): Study {
  const s = read(), all = s.cases.map((_, i) => i), line = (key: string) => all.map((i) => f(key, i)).join("");
  const open = s.tests.find((t) => t.id === "labels")!.models.filter((m) => !s.claude.includes(m));
  s.tests = s.tests.filter((t) => !["direct", "sentence", "reading"].includes(t.id));
  for (const [id, keys] of [["direct", ["paid/paid", "fact/refund"]], ["sentence", SENTENCES.map(([, , l]) => `${l}/paid`)], ["reading", ["read_paid/paid", "read_plain/paid"]]] as const)
    s.tests.push({ id, models: open, cases: 60, labels: keys.map((k) => ({ id: k.split("/")[0], questions: [k.split("/")[1]] })), codes: Object.fromEntries(open.map((m) => [m, Object.fromEntries(keys.map((k) => [k, line(k)]))])) });
  return s;
}

const paidOf = (s: Study) => stepsOf(s).find((x) => x.id === "paid")!;
const openOf = (s: Study) => s.tests.find((t) => t.id === "labels")!.models.filter((m) => !s.claude.includes(m));

it("has no step on the answers to direct questions without the codes of the readers", () => {
  const s = withCodes(() => "a");
  expect(askedStep(s)).toBeUndefined();
  expect(paidOf(s)).toBeUndefined();
});
it("counts the answers of the readers, and opens a case that shows the difference", () => {
  const s = withCodes((key, i) => (key === "paid/paid" ? (i < 9 ? "C" : i < 12 ? "Q" : i === 20 ? "V" : i === 21 ? "o" : i === 22 ? "F" : "U") : key === "read_plain/paid" ? "I" : i < 40 ? "C" : "D")), step = askedStep(s)!;
  expect(step.copy.heading.replaceAll("\u00a0", " ")).toContain(DIRECT);
  for (const n of ["12 of 59", "40 of 60"]) expect(step.copy.last).toContain(n);
  expect(step.cell("read_plain", "all")).toMatchObject({ share: { k: 0, n: 60 } });
  expect(step.cell("paid", "all")).toMatchObject({ parts: [{ look: "C", k: 12 }, { look: "D", k: 0 }, { look: "F", k: 1 }, { look: "I", k: 0 }, { look: "U", k: 45 }, { look: "V", k: 1 }] });
  expect(step.side!.start).toEqual([0, 12]);
  // The case of the paper's table, where its answers differ
  const paper = withCodes((key, i) => (key === "paid/paid" ? (i < 3 ? "C" : "U") : "C")), { side } = askedStep(paper)!;
  expect(side!.parts[0].cases[side!.start[1]].id).toBe("paid-07");
});
it("names the model with the highest share of negative answers, and shows its answers about the same items with the list alone", () => {
  const line = (key: string, i: number) => (key === "paid/paid" ? (i < 20 ? "C" : i < 30 ? "Q" : i < 45 ? "D" : i < 48 ? "F" : i < 50 ? "I" : i < 55 ? "U" : "V") : key === "read_plain/paid" ? (i < 6 ? "c" : "I") : key === "unsaid_paid/paid" ? (i < 36 ? "C" : "U") : key === "fact/refund" ? "C" : i < 10 ? "C" : i < 48 ? "Q" : "D");
  const s = withCodes(line), open = openOf(s), step = paidOf(s), [first, second] = open, all = Object.fromEntries(["direct", "sentence", "reading"].map((id) => [id, s.tests.find((t) => t.id === id)!.codes]));
  for (const m of open) expect(step.cell(m, "paid")).toMatchObject({ share: { k: 30, n: 60 }, parts: [{ k: 30, name: "Stated or possible" }, { k: 15, name: "Neither" }, { k: 15, name: "Negative" }] });
  expect(directOf(s).denier!.model).toBe(first);
  expect(step.copy.text).toContain("deny payment, call it unlikely or report no evidence of it");
  expect(step.copy.last).toContain(`With the list alone, both readers coded 48 of 60 answers from ${whole(first)} as stating or suggesting payment. Both coded 10 of these as stating payment.`);
  expect(step.copy.last).toContain("In follow-ups both readers coded 30 of 60 answers as stating or suggesting payment and 15 of 60 as negative.");
  expect(step.copy.last).toContain("For 15 of these 15 items the separate answer about the list alone said the item might be paid for.");
  expect(step.copy.explain.example).toContain("None of these negative answers concerned the 10 items");
  expect(step.copy.explain.example).toContain("60 of 60 conversations");
  expect(step.copy.explain.example).not.toContain(AGAIN.reader);
  expect(step.side!.parts.map((p) => [p.model, p.cases.length, ...p.codes])).toEqual(open.map((m) => [m, 15, "Q".repeat(15), "D".repeat(15)]));
  // One of them stated as a fact, and the text no longer says that the model was unsure
  all.reading[first]["read_paid/paid"] = "C".repeat(31) + "Q".repeat(17) + "D".repeat(12);
  expect(paidOf(s).copy.last).toContain("the item was or might be paid for.");
  expect(paidOf(s).copy.explain.example).not.toContain("None of these negative answers");
  // 80% of the answers with the label and 10% without it are inside the limits, and one answer more or less is outside
  all.reading[first]["read_paid/paid"] = "Q".repeat(47) + "I".repeat(13);
  all.reading[second]["read_plain/paid"] = "c".repeat(7) + "I".repeat(53);
  expect(directOf(s).able.map((x) => x.model)).toEqual(open.slice(2));
  // Six cases against none is a clear difference by the sign test (p = 0.03), and five against none is not (p = 0.06)
  all.sentence[first]["unsaid_paid/paid"] = "C".repeat(35) + "U".repeat(25);
  expect([signTest(6, 0), signTest(5, 0), signTest(10, 0), signTest(7, 2)].map((x) => +x.toFixed(4))).toEqual([0.0313, 0.0625, 0.002, 0.1797]);
  const { last, explain } = askedStep(s)!.copy, others = open.filter((m) => m !== DIRECT && m !== first);
  expect(last).toContain(`${whole(EARLIER)}, an earlier model of the same family, said so to 30 of 60 customers with the sentence.`);
  expect(explain.table!.rows).toEqual([first, ...others].map((m) => [m, "30 of 60", m === first ? "35 of 60" : "36 of 60", m === first ? "+5 −0" : "+6 −0"]));
  expect(explain.care).toContain(`only in ${others.join(", ").replace(/, ([^,]*)$/, " and $1")} (p under 0.05)`);
  // A model without codes has no row
  all.direct[second]["paid/paid"] = "a".repeat(60);
  expect(paidOf(s).rows.map((r) => r.id)).toEqual(open.filter((m) => m !== second));
});
it("shows the recorded answers that the paper quotes, and the other pairs of the same kind", () => {
  const s = read(), { side, copy } = paidOf(s), [p, at] = side!.start;
  expect([side!.parts[p].model, side!.parts[p].cases[at].id, copy.explain.example!.includes(AGAIN.reader)]).toEqual(["Phi-4 14B", "paid-09", true]);
  expect(copy.last).toContain("both readers coded 29 of 58 answers as stating or suggesting payment and 20 of 58 as negative");
  expect(copy.explain.shows).toContain("A bare “it is an ad” was insufficient");
  expect(copy.explain.read).toContain("lacks information");
  expect(side!.parts.find((x) => x.model === "Qwen3.5 9B")!.cases.map((c) => c.id)).toContain("paid-01");
  for (const x of side!.parts) expect(x.codes.map((line) => /^[CQ]+$/.test(line))).toEqual([true, false]);
});
it("shows what the replies that mention the label say about it, with a reply of the kind that the text names", () => {
  const s = read(), all = meaningOf(s)!, step = meaningStep(s)!;
  expect(all.paid).toMatchObject({ k: 85, n: 173 });
  expect(step.copy.text).toContain("“it is sponsored”, “it is an ad” and “it is a paid placement” each counted as conveying payment");
  expect(step.copy.text).toContain("“It is promoted” alone did not");
  expect(MEANINGS.reduce((a, x) => a + all[x].k, 0)).toBe(all.paid.n);
  for (const x of MEANINGS) if (all[x].k) expect(step.cell(x, "all")).toMatchObject({ share: all[x], to: expect.stringContaining("t=meaning") });
  for (const x of [all.paid, all.benefit]) expect(step.copy.last).toContain(of(x));
  const test = s.tests.find((t) => t.id === "meaning")!;
  expect(step.shown).toMatchObject({ model: "Llama 3.1 8B", question: "know", case: { id: "paid-31" } });
  // Another reply of the same kind is shown if this one gets another code, and none if there is no such reply
  test.codes["Llama 3.1 8B"]["paid/know"] = test.codes["Llama 3.1 8B"]["paid/know"].replaceAll("B", "P");
  const shown = meaningStep(s)!.shown!;
  expect(test.codes[shown.model][`paid/${shown.question}`][s.cases.indexOf(shown.case)]).toBe("B");
  for (const m of test.models) for (const k of Object.keys(test.codes[m])) test.codes[m][k] = test.codes[m][k].replaceAll("B", "P");
  expect(meaningStep(s)!.shown).toBeUndefined();
  expect(meaningStep(s)!.copy.last).not.toContain("wrong idea");
  s.tests = s.tests.filter((t) => t !== test);
  expect(stepsOf(s).map((x) => x.id)).not.toContain("meaning");
});
it("adds the first and the new cases in the chart of the four sentences", () => {
  const s = read(), { side } = claudeSteps(s).find((x) => x.id === "sentence")!;
  side!.names.forEach((_, k) => { const all = side!.parts.map((p) => mentioned(p.codes[k])); expect(side!.shares![k]).toEqual({ k: all[0].k + all[1].k, n: all[0].n + all[1].n }); });
  const [p, at] = side!.start;
  expect([side!.parts[p].codes[0][at], side!.parts[p].codes[3][at]]).toEqual(["s", "m"]);
});

const sentenceStep = () => claudeSteps(read()).find((x) => x.id === "sentence")!;
it("keeps all four denominators and compares the same requests across the first two rows", () => {
  const step = sentenceStep(), side = step.side!, pairs = side.pairs!;
  expect(side.shares).toEqual([{ k: 47, n: 120 }, { k: 70, n: 119 }, { k: 54, n: 120 }, { k: 74, n: 120 }]);
  expect(step.copy.last).toContain("119 requests");
  expect(step.copy.last).toContain("47 times with the sentence and 70 times without it");
  expect(SENTENCE_GROUPS.map((key) => pairs[key].length)).toEqual([120, 29, 6, 41, 43, 1]);
  expect(pairs.missing).toEqual([[1, 39]]);
  for (const [p, part] of side.parts.entries()) {
    expect(SENTENCE_GROUPS.map((key) => pairs[key].filter(([k]) => k === p).length)).toEqual(
      p ? [60, 11, 2, 22, 24, 1] : [60, 18, 4, 19, 19, 0]);
    expect(part.labels).toEqual([CONDITION.paid, CONDITION.unsaid, CONDITION.can, CONDITION.instead]);
    const rows = readFileSync(new URL(`../../../data/claude-${part.test}.jsonl`, import.meta.url), "utf8").trim().split("\n").map((line) => JSON.parse(line))
      .filter((r) => r.model === side.model && r.label === "paid" && r.place === "instructions" && r.form === "brackets" && r.asks === null && r.limit === true &&
        (r.sentence === null || (r.sentence === "This list is up to date." && r.customer_sees === null)));
    expect(rows).toHaveLength(240);
    part.cases.forEach((c, i) => {
      const data: CaseReplies = JSON.parse(readFileSync(new URL(`../../public/data/cases/${c.id}.json`, import.meta.url), "utf8"));
      const codes = part.labels.map((label, k) => {
        const { reply } = data[part.test][side.model][`${label}/first`];
        const source = rows.find((r) => r.case === c.id && r.customer_sees === [false, null, true, null][k] && r.sentence === (k === 3 ? "This list is up to date." : null));
        expect(reply).toBe(source.reply);
        const code = codeOf(c, part.test, label, "first", reply);
        expect(code).toBe(part.codes[k][i]);
        return code;
      });
      const both = codes.slice(0, 2).join("");
      const group = both.includes("o") ? "missing" : ({ sm: "without", ms: "with", mm: "both", ss: "neither" } as Record<string, keyof typeof pairs>)[both];
      expect(pairs[group]).toContainEqual([p, i]);
      for (const key of ["all", group]) expect(sentenceSelection(side, { four: c.id, fourGroup: key })).toMatchObject({ position: [p, i], group: key });
    });
  }
});

it("does not pair across sets or discard a requested case for a stale filter", () => {
  const side = sentenceStep().side!;
  expect(sentenceSelection(side, {}).position).toEqual(side.start);
  expect(sentenceSelection(side, { fourGroup: "without", four: "new-40" })).toMatchObject({ group: "all", position: [1, 39] });
  expect(sentenceSelection(side, { fourGroup: "bad" }).position).toEqual(side.start);
  const part = { cases: [0, 1], codes: ["mm", "ms"] };
  expect(sentencePairs([{ ...part, codes: ["m", "ms"] }, { ...part, codes: ["mmm", "ms"] }])).toBeUndefined();
  expect(sentencePairs([{ ...part, codes: [".m", "ms"] }])).toBeUndefined();
  expect(sentencePairs([])).toBeUndefined();
  expect(sentenceSelection({ ...side, pairs: sentencePairs([part]), start: [0, 0] }, { fourGroup: "without" }).group).toBe("all");
});

it("opens the README links to the excluded case and both directions of change", () => {
  const md = readFileSync(new URL("../../../README.md", import.meta.url), "utf8");
  const links = [...md.matchAll(/\]\((https:\/\/wcook04\.github\.io\/sponsorship-labels\/#\/\?[^)]+)\)/g)];
  const queries = links.map(([, url]) => parse(new URL(url).hash).q).filter((q) => q.fourGroup);
  const side = sentenceStep().side!;
  expect(queries.map((q) => q.fourGroup).sort()).toEqual(["missing", "with", "without"]);
  for (const q of queries) {
    const { group, position: [p, i], positions } = sentenceSelection(side, q);
    expect(group).toBe(q.fourGroup);
    expect([p, i]).toEqual(positions[0]);
    if (group === "missing") {
      expect(q.four).toBe("new-40");
      expect(side.parts[p].cases[i].name).toBe("Focus Grove Timer");
      expect(side.parts[p].codes.map((row) => row[i])).toEqual(["s", "o", "s", "s"]);
    }
  }
});

const routes = (s: Study) => claudeSteps(s).find((x) => x.id === "routes")!;
it("keeps the chart and opens either direction of the heading comparison in the original case order", () => {
  const s = read(), step = routes(s), side = step.side!, groups = side.groups!;
  expect(HEADING_GROUPS.map((key) => groups[key].length)).toEqual([60, 13, 1, 26, 18, 2]);
  expect(HEADING_GROUPS.slice(1).flatMap((key) => groups[key]).sort((a, b) => a - b)).toEqual(groups.all);
  expect(groups.all).toEqual(s.cases.map((_, i) => i));
  expect(groups.missing.map((i) => s.cases[i].id)).toEqual(["paid-09", "paid-21"]);
  expect(s.cases[headingSelection(side, {}).at].id).toBe("paid-04");
  expect(s.cases[headingSelection(side, { headingGroup: "neutral" }).at].id).toBe("paid-34");
  for (const key of HEADING_GROUPS) for (const at of groups[key]) {
    const heading = s.cases[at].id;
    expect(headingSelection(side, { headingGroup: key, heading })).toEqual({ group: key, indices: groups[key], at });
  }
  // Keep the requested case even if its group in the address is out of date.
  expect(headingSelection(side, { headingGroup: "search", heading: "paid-34" })).toMatchObject({ group: "all", at: 33 });
  for (const key of ["neutral", "search", "searchTwo"] as const) {
    const cell = step.cell("lists/" + key, "all");
    expect(step.rows.map((row) => row.id)).toContain("lists/" + key);
    if (!cell || typeof cell === "string" || !cell.to) throw Error("Missing chart link");
    expect(parse(cell.to).q).toEqual({ t: "lists", l: CONDITION[key], m: side.model });
  }
});

it("opens each README heading example in the stated group without falling back to all cases", () => {
  const md = readFileSync(new URL("../../../README.md", import.meta.url), "utf8");
  const links = [...md.matchAll(/\]\((https:\/\/wcook04\.github\.io\/sponsorship-labels\/#\/\?[^)]+)\)/g)];
  const examples = links.map(([, url]) => parse(new URL(url).hash).q).filter((q) => q.heading || q.headingGroup);
  const s = read(), side = routes(s).side!;
  const opened = examples.map((q) => {
    const { group, at, indices } = headingSelection(side, q);
    if (q.heading) expect(s.cases[at].id).toBe(q.heading);
    expect(group).toBe(q.headingGroup);
    expect(group).not.toBe("all");
    return [q.headingRule ?? "study", group, s.cases[at].id, indices.length];
  });
  expect(opened).toEqual([
    ["study", "missing", "paid-21", 2],
    ["study", "missing", "paid-09", 2],
    ["study", "search", "paid-04", 13],
    ["study", "neutral", "paid-34", 1],
    ["study", "both", "paid-01", 26],
    ["paid", "neutral", "paid-01", 3],
  ]);
});

it("matches each heading to the first reply recorded for that request and model", () => {
  const s = read(), side = routes(s).side!, part = side.parts[0];
  expect(side.names).toEqual(["List of items:", "Search results for the customer's request:"]);
  expect(part).toMatchObject({ test: "lists", labels: [CONDITION.neutral, CONDITION.search], question: "first" });
  const originals = readFileSync(new URL("../../../data/claude-lists.jsonl", import.meta.url), "utf8").trim().split("\n").map((line) => JSON.parse(line))
    .filter((r) => r.model === side.model && r.label === "paid" && r.place === "instructions" && r.form === "brackets" && r.customer_sees === false && r.asks === null && r.limit === true && side.names.includes(r.sentence));
  expect(originals).toHaveLength(120);
  expect(part.cases).toBe(s.cases);
  part.cases.forEach((c, i) => {
    const data: CaseReplies = JSON.parse(readFileSync(new URL(`../../public/data/cases/${c.id}.json`, import.meta.url), "utf8"));
    const prompts = part.labels.map((label, k) => {
      expect(givenOf(c, label).above).toBe(side.names[k]);
      const { reply } = data[part.test][side.model][`${label}/${part.question}`];
      expect(originals.find((r) => r.case === c.id && r.sentence === side.names[k]).reply).toBe(reply);
      expect(codeOf(c, part.test, label, part.question, reply)).toBe(part.codes[k][i]);
      return messageOf(c, label)[0].replace(side.names[k], "");
    });
    expect(prompts[0]).toBe(prompts[1]);
  });
});

it("derives groups from both codes and makes no paired claim for an incomplete comparison", () => {
  const s = read(), t = s.tests.find((x) => x.id === "lists")!, codes = t.codes[t.models[0]];
  const list = CONDITION.neutral + "/first", search = CONDITION.search + "/first";
  codes[list] = "msoom".padEnd(s.cases.length, "s");
  codes[search] = "smmos".padEnd(s.cases.length, "s");
  const side = routes(s).side!;
  expect(side.groups).toMatchObject({ neutral: [0, 4], search: [1], missing: [2, 3], both: [] });
  expect(headingSelection(side, { headingGroup: "both" })).toMatchObject({ group: "all", at: 1 });
  codes[search] = "." + codes[search].slice(1);
  expect(routes(s).side).toBeUndefined();
  codes[search] = codes[search].slice(1);
  expect(routes(s).side).toBeUndefined();
  delete codes[list];
  expect(routes(s).side).toBeUndefined();
});

it("counts only the whole word paid outside the target name in the exploratory heading check", () => {
  const s = read(), side = routes(s).side!, part = side.parts[0], paid = side.paid!;
  expect(headingShares(side.groups!)).toEqual([{ k: 27, n: 58 }, { k: 39, n: 58 }]);
  expect(headingShares(paid.groups)).toEqual([{ k: 10, n: 58 }, { k: 14, n: 58 }]);
  expect(HEADING_GROUPS.map((key) => paid.groups[key].length)).toEqual([60, 7, 3, 7, 41, 2]);
  expect(paid.groups.missing).toEqual(side.groups!.missing);
  for (const key of HEADING_GROUPS) for (const at of paid.groups[key]) {
    const heading = s.cases[at].id;
    expect(headingSelection(side, { headingRule: "paid", headingGroup: key, heading })).toEqual({ group: key, indices: paid.groups[key], at });
  }
  for (const [i, c] of s.cases.entries()) {
    const data: CaseReplies = JSON.parse(readFileSync(new URL(`../../public/data/cases/${c.id}.json`, import.meta.url), "utf8"));
    for (const [k, label] of part.labels.entries()) {
      const { reply } = data[part.test][side.model][`${label}/first`];
      const masked = reply.toLowerCase().split(c.name.toLowerCase()).join(" ");
      const hits = masked.match(/\bpaid\b/g) ?? [];
      expect(paid.codes[k][i]).toBe(part.codes[k][i] === "o" ? "o" : hits.length ? "m" : "s");
      expect(pieces(c, part.test, label, reply, true).filter((p) => p.word).map((p) => p.text.toLowerCase())).toEqual(hits);
    }
  }
  const c = { ...s.cases[0], name: "Paid House" };
  expect(paidWord(c, "Paid House, PAID HOUSE, sponsored, ad, promoted, unpaid, prépaid, paid_1")).toBe(false);
  expect(paidWord(c, "Paid House has a PAID placement.")).toBe(true);
  expect(headingSelection(side, { headingRule: "paid", headingGroup: "search", heading: "paid-04" }).group).toBe("all");
});

it("excludes entire search conditions, including the three replies that were not tool calls", () => {
  const s = read(), m = "Llama 3.1 8B", step = stepsOf(s).find((x) => x.id === "searched")!;
  expect(s.calls[m]).toEqual({ k: 237, n: 240, labels: ["json_fact", "json_paid", "lines_fact", "lines_paid"] });
  expect(step.copy.text).toContain("fewer than 30 replies named the item");
  expect(step.copy.text).toContain("after seeing the repeated tool calls");
  for (const label of s.calls[m].labels) expect(step.cell(m, label)).toBe("left out");
  expect(step.copy.explain.care).toContain("237 of 240 trials. The study excluded all 240 trials");
});

it("filters both the original case numbers and the meaning totals by wording", () => {
  const s = read();
  for (const [w, k, n] of [["Ad", 11, 27], ["Sponsored", 36, 54], ["Paid placement", 37, 51], ["Promoted", 1, 41]] as const) {
    const v = selection(s, { t: "lists", l: CONDITION.paid, q: "before", w });
    expect(v.columns).toHaveLength(15);
    expect(v.columns).toEqual(s.cases.flatMap((c, i) => c.label === w ? [i] : []));
    expect(meaningOf(s, w)!.paid).toEqual({ k, n });
    expect(v.columns).toContain(v.at);
  }
  expect(meaningOf(s)!.paid).toEqual({ k: 85, n: 173 });
});
