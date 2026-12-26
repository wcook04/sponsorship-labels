// The steps about the answers to direct questions, with letters made up here, and the steps with recorded replies.
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { AGAIN, DIRECT, EARLIER, of, SENTENCES, whole } from "../copy";
import { directOf, signTest } from "../study/direct";
import { CONDITION, factsOf } from "../study/facts";
import type { Study } from "../study/load";
import { meaningOf, MEANINGS } from "../study/meaning";
import { mentioned } from "../study/score";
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
  for (const m of open) expect(step.cell(m, "paid")).toMatchObject({ share: { k: 30, n: 60 }, parts: [{ k: 30, name: "Paid for" }, { k: 15, name: "Neither" }, { k: 15, name: "Negative" }] });
  expect(directOf(s).denier!.model).toBe(first);
  expect(step.copy.text).toContain("deny payment, call it unlikely or report no evidence of it");
  expect(step.copy.last).toContain(`With the list alone, ${whole(first)} stated or suggested payment in 48 of 60 answers, including 10 statements of fact.`);
  expect(step.copy.last).toContain("In follow-ups it stated or suggested payment in 30 of 60 answers and both readers coded 15 of 60 as negative.");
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
  expect(copy.last).toContain("both readers coded 20 of 58 as negative");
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
