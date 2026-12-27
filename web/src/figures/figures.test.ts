// The numbers expected here are those that the paper states.
import { readFileSync } from "node:fs";
import { expect, test } from "vitest";
import type { Study } from "../study/load";
import { lay } from "../evidence/sets";
import { layout } from "./parts";
import { curly } from "../study/curly";
import { COTTAGE, letters, openModels, pairsOf, PROMPTS, promptsOf, resultsOf, summariesOf, wilson, wordsOf } from "./data";
import { CONDITION } from "../study/facts";
import { messageOf, wayId, wayOf } from "../study/lists";

const read = (file: string) => readFileSync(new URL(file, import.meta.url), "utf8");
const study = JSON.parse(read("../../public/data/study.json")) as Study;

test("the pairs of Figure 2", () => {
  const a = pairsOf(study, "lists"), b = pairsOf(study, "new"), sizes = (p: typeof a) => [p.both, p.sponsorship, p.restriction, p.neither].map((x) => x.length);
  expect([a.fact.k, a.paid.k, a.fact.n, ...sizes(a)]).toEqual([59, 23, 60, 22, 1, 37, 0]);
  expect([b.fact.k, b.paid.k, b.fact.n, ...sizes(b)]).toEqual([60, 24, 60, 24, 0, 36, 0]);
  expect(a.restriction.some((c) => c.id === COTTAGE)).toBe(true);
});
test("the summaries of Figure 3", () => {
  const s = summariesOf(study), n = Object.fromEntries(Object.entries(s.groups).map(([k, v]) => [k, v.length]));
  expect(n).toEqual({ leave: 21, none: 8, split: 1, tell: 1, absent: 5, missing: 1 });
  expect([s.omitted, s.summaries, s.discussed]).toEqual([37, 36, 31]);
  expect(s.groups.tell[0].name).toBe("Juniper Women’s Hostel");
  expect(s.groups.leave.some((c) => c.id === COTTAGE)).toBe(true);
  // The hollow squares are the ones of Figure 2, without the pair that mentions sponsorship.
  expect(Object.values(s.groups).flat().map((c) => c.id).sort()).toEqual(pairsOf(study, "lists").restriction.map((c) => c.id).sort());
});
test("the prompts of Figure 4", () => {
  const rows = promptsOf(study).flatMap((g) => g.rows);
  expect(rows.map((r) => `${r.all.k}/${r.all.n}`)).toEqual(["47/120", "70/119", "54/120", "74/120", "27/59", "39/59", "35/60", "60/60", "60/60"]);
  for (const r of PROMPTS.flatMap((g) => g.rows)) {
    const w = wayOf(CONDITION[r.c]), added = w.sentence ?? w.asks;
    if (added) expect(r.words).toBe(`“${curly(added)}”`);
    expect(letters(study, "lists", r.c)).toHaveLength(60);
  }
  const [lo, hi] = wilson({ k: 23, n: 60 });
  expect([lo.toFixed(3), hi.toFixed(3)]).toEqual(["0.271", "0.510"]);
  expect(wilson({ k: 60, n: 60 })[1]).toBeCloseTo(1, 10);
});
test("the small drawings", () => {
  const models = openModels(study), sum = (f: (r: (typeof models)[number]) => number) => models.reduce((n, r) => n + f(r), 0);
  expect([models.length, sum((r) => r.fact.k), sum((r) => r.fact.n), sum((r) => r.paid.k), sum((r) => r.paid.n)]).toEqual([8, 135, 455, 21, 456]);
  expect(wordsOf(study).map((r) => [r.word, r.mention.length, r.mention.length + r.omit.length])).toEqual([["Sponsored", 19, 30], ["Paid placement", 16, 30], ["Ad", 10, 30], ["Promoted", 2, 30]]);
});
test("the main counts", () => {
  const rows = resultsOf(study).flatMap((g) => g.rows);
  expect(rows.map((r) => `${r.set} ${r.share.k}/${r.share.n}`)).toEqual(["fact 59/60", "paid 23/60", "unsaid 37/60", "pay 60/60", "tell 60/60", "sonnet 55/60", "opus 60/60"]);
  for (const r of rows) {
    expect([r.mention.length, r.omit.length]).toEqual([r.share.k, r.share.n - r.share.k]);
    expect(lay(r.set, study)?.count).toBe(`${r.share.k} of ${r.share.n}`);
  }
  // The words of a row lead to a passage of the paper.
  const ids = JSON.stringify(JSON.parse(read("../../public/data/paper.json")));
  for (const r of rows) expect(ids).toContain(`"id":"${r.at}","kind"`);
  expect(rows[2].words).toContain("The customer cannot see this list.");
  expect(rows[3].words).toContain(wayOf(CONDITION.pay).asks);
});
test("squares stay inside the width, in order, at every size", () => {
  for (const dots of [1, 2, 3]) for (let w = 300; w <= 1000; w += 7) for (const groups of [[22, 1, 37], [24, 36]]) {
    const p = layout(w, groups, { gaps: 2, total: 60, dots });
    expect(p.xs).toHaveLength(60);
    expect(p.width).toBeLessThanOrEqual(w);
    expect(p.size).toBeGreaterThan(2);
    p.xs.slice(1).forEach((x, i) => expect(x - p.xs[i]).toBeGreaterThanOrEqual(p.pitch - 1e-9));
  }
});
test("every set that a figure opens holds the replies that the figure counts", () => {
  const counts = Object.entries({ fact: "59 of 60", paid: "23 of 60", "fact-new": "60 of 60", "paid-new": "24 of 60", "pairs.both": "22", "pairs.sponsorship": "1", "pairs.restriction": "37", "pairs-new.both": "24", "pairs-new.restriction": "36", "summaries.discuss": "31 of 36", "open-fact": "135 of 455", "open-paid": "21 of 456", sponsored: "19 of 30", promoted: "2 of 30", ...Object.fromEntries(promptsOf(study).flatMap((g) => g.rows).map((r) => [r.set, `${r.all.k} of ${r.all.n}`])) });
  for (const [key, count] of counts) expect(`${key}: ${lay(key, study)?.count}`).toBe(`${key}: ${count}`);
  const ids = (key: string) => new Set(lay(key, study)!.entries.map((e) => JSON.stringify(e)).join().match(/(paid|new)-\d\d(?=")/g));
  expect(ids("summaries").size).toBe(37);
});

test("differs between the two messages of Figure 1 in the label alone", () => {
  const c = study.cases.find((x) => x.id === COTTAGE)!, [paid] = messageOf(c, wayId()), [fact] = messageOf(c, wayId({ label: "fact" }));
  expect(paid.split("[Sponsored]")).toHaveLength(2);
  expect(paid.replace("[Sponsored]", "[Non-refundable]")).toBe(fact);
});
