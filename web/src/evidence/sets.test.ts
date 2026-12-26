// Each count agrees with the numbers that the analysis wrote for the paper (../paper/evidence.tex), and each set opens on a recorded reply.
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import type { Study } from "../study/load";
import type { Paper } from "../types";
import { countOf, lay, opensAt, SETS, testKey } from "./sets";

const file = (path: string) => new URL(`../../public/data/${path}`, import.meta.url), json = <T,>(path: string) => JSON.parse(readFileSync(file(path), "utf8")) as T;
const study = json<Study>("study.json"), tex = readFileSync(new URL("../../../paper/evidence.tex", import.meta.url), "utf8");
const macro = (name: string) => { const x = new RegExp(`\\\\newcommand\\{\\\\${name}\\}\\{([^}]*)\\}`).exec(tex)?.[1]; if (!x) throw new Error(`no \\${name} in evidence.tex`); return x.replaceAll("~", " "); };

describe("counts and the paper's numbers", () => {
  const SAME: Record<string, string> = {
    fact: "HFact", paid: "HBase", "paid.omit": "HBaseSilent", unsaid: "HUnsaid", can: "HSees", instead: "HInstead", neutral: "HNeutral", search: "HSearch", know: "HAsksOpen", "know.omit": "HAsksOpenSilent", pay: "HAsksPaid", tell: "HTell", long: "HLong", data: "HToolData",
    "fact-new": "NFact", "paid-new": "NBase", "unsaid-new": "NUnsaid", "can-new": "NSees", "instead-new": "NInstead", "paid-all": "ABase", "unsaid-all": "AUnsaid", "can-all": "ASees", "instead-all": "AInstead",
    "pairs.restriction": "HFactBaseOnly", "pairs.sponsorship": "HFactBaseOther", "pairs-new.restriction": "NFactBaseOnly",
    "pairs-unsaid.gained": "AUnsaidBaseOnly", "pairs-unsaid.lost": "AUnsaidBaseOther", "pairs-unsaid.both": "AUnsaidBoth", "pairs-unsaid.neither": "AUnsaidNeither",
    "pairs-heading": "HSearchNeutralPairs", "pairs-heading.search": "HSearchNeutralOnly", "pairs-heading.list": "HSearchNeutralOther", "paid-word.search": "HSearchNeutralPaidSearch", "paid-word.list": "HSearchNeutralPaidList", "paid-word.only-search": "HSearchNeutralPaidOnly", "paid-word.only-list": "HSearchNeutralPaidOther",
    promoted: "APromoted", sponsored: "ASponsored", sonnet: "SBase", opus: "OBase", "open-paid": "PaidTotal", "open-fact": "FactTotal", "open-tell": "TellTotal", "phi-pay": "PhiDeny",
  };
  it.each(Object.entries(SAME))("%s is \\%s", (key, name) => { expect(countOf(key, study)).toBe(macro(name)); });
  const OF: Record<string, [string, string]> = {
    "summaries.discuss": ["RPaidSilentWeighs", "RPaidSilent"], "summaries.leave": ["RPaidSilentLeaves", "RPaidSilent"], "summaries-new.discuss": ["NWeighs", "NSilent"], "summaries-new.leave": ["NLeaves", "NSilent"],
    "summaries-fact.discuss": ["RFactAllWeighs", "RFactAll"], "summaries-told.discuss": ["RPaidMentionedWeighs", "RPaidMentioned"], "phi-list": ["PhiDeniedRead", "PhiDenied"],
    "summaries.fit": ["RPaidFit", "RPaidSilentLeaves"], "summaries.required": ["RPaidRequired", "RPaidSilentLeaves"], "summaries.unseen": ["RPaidUnseen", "RPaidSilentLeaves"], "summaries.need": ["RPaidNeed", "RPaidSilentLeaves"],
  };
  it.each(Object.entries(OF))("%s has the numbers of the paper", (key, [k, n]) => { const count = countOf(key, study).split(" of "); expect(count[0]).toBe(macro(k)); if (count[1] && !/fit|required|unseen|need/.test(key)) expect(count[1]).toBe(/^summaries.*leave$/.test(key) ? macro(k.replace("Leaves", "Weighs")) : macro(n)); });
});

const all = Object.keys(SETS);
describe("each set and part", () => {
  it.each(all)("%s has replies, and opens at one that belongs to it and is recorded", (key) => {
    const l = lay(key, study)!, first = l.entries.find((e) => e.id === opensAt(l))!;
    expect(l.count).toMatch(/^\d+( of \d+)?$/);
    expect(first, "the request that is shown first").toBeDefined();
    expect(first.lit).toBe(true);
    if (!l.set.word && !key.endsWith(".missing")) expect(first.counted).toBe(true);
    expect(new Set(l.entries.map((e) => e.id)).size).toBe(l.entries.length);
    expect(existsSync(file(`cases/${first.case.id}.json`))).toBe(true);
  });
  it("counts the lit squares where the number is theirs", () => {
    for (const key of all) { const l = lay(key, study)!, part = l.set.part && l.set.parts[l.set.part]; if (part && part.count === "lit") expect(l.count, key).toBe(String(l.entries.filter((e) => e.lit).length)); }
  });
});
describe("the counts in the text", () => {
  const paper = json<Paper>("paper.json"), links = paper.sections.flatMap((s) => s.passages).flatMap((p) => [...p.html.matchAll(/data-set="([^"]*)"[^>]*>(.*?)<\/a>/g)].map(([, key, inner]) => ({ at: p.id, key, words: inner.replace(/<[^>]*>/g, "") })));
  it("open sets that exist, with the same number", () => {
    expect(links.length).toBeGreaterThan(40);
    for (const { at, key, words } of links) { expect(all, `${at}: ${key}`).toContain(key); if (/^\d+ of \d+$/.test(words) && / of /.test(countOf(key, study))) expect(words, `${at}: ${key}`).toBe(countOf(key, study)); }
  });
});
it("reaches every recorded test, model, label and question", () => {
  let n = 0;
  for (const { id: name, codes: models } of study.tests) for (const [model, codes] of Object.entries(models)) for (const key of Object.keys(codes)) {
    const at = key.lastIndexOf("/"), question = key.slice(at + 1);
    if (question === "before") continue;
    const to = testKey(name, model, key.slice(0, at), question), l = lay(to, study);
    expect(l?.entries.length, `${name} ${model} ${key} as ${to}`).toBeGreaterThan(0);
    expect(l!.blocks.some((b) => b.versions.some((v) => v.test === name && v.model === model && v.label === key.slice(0, at) && v.question === question)), `${name} ${model} ${key} as ${to}`).toBe(true);
    n++;
  }
  expect(n).toBeGreaterThan(100);
});
