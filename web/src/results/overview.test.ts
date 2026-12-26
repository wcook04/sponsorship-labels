// The counts in the overview are the counts that the paper prints.
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { FRONT, of, STUDIES, whole } from "../copy";
import type { Study } from "../study/load";
import { overviewOf } from "./Overview";
import { claudeSteps, stepsOf } from "./steps";

const read = (path: string) => readFileSync(new URL(path, import.meta.url), "utf8");
const study = (): Study => JSON.parse(read("../../public/data/study.json"));
const theirs = Object.fromEntries([...read("../../../paper/evidence.tex").matchAll(/\\newcommand\{\\(\w+)\}\{([^{}]*)\}/g)].map((m) => [m[1], m[2]]));

it("states the counts of the paper for each of the four questions", () => {
  const all = overviewOf(study()), counts = Object.fromEntries(all.map((a) => [a.part, a.lines.map((l) => of(l.share))])), answer = (p: string) => all.find((a) => a.part === p)!.answer.replaceAll("\u00a0", " ");
  expect(counts).toEqual({
    labels: [theirs.HFact, theirs.HBase],
    reasoning: [theirs.RPaidSilentWeighs, theirs.RPaidSilentLeaves].map((k) => `${k} of ${theirs.RPaidSilent}`),
    changes: [theirs.ABase, theirs.AInstead, theirs.HToolData, theirs.HTell],
    asks: [theirs.HAsksPaid, theirs.PhiTold, theirs.GemmaBase],
  });
  expect(answer("labels")).toContain(`${theirs.NFact} and ${theirs.NBase}`);
  expect(answer("asks")).toContain(`Both readers coded ${theirs.PhiDeny} follow-up answers from ${whole("Phi-4 14B").replaceAll("\u00a0", " ")} as negative`);
  expect(answer("asks")).toContain("deny payment, call it unlikely or report no evidence of it");
});
it("gives the main comparison before the example, including on phones", () => {
  expect(FRONT.lede(study())).toContain(`restriction in ${theirs.HFact} replies and sponsorship in ${theirs.HBase}`);
});

it("keeps the extended reading list and links each shared study to the paper’s source", () => {
  const works = STUDIES.groups.flatMap((g) => g.all);
  expect(works).toHaveLength(34);
  for (const work of works) expect(new URL(work.to).protocol).toBe("https:");
  const paper = read("../../../paper/report.tex").replaceAll("\\#", "#").replaceAll("\\%", "%");
  const common = works.filter((x) => paper.includes(x.to.replace(/^https:\/\/(doi\.org|arxiv\.org\/abs)\//, "")));
  expect(common.map((x) => x.who).sort()).toEqual([
    "Allouah et al. (2026)", "Chen et al. (2025)", "Hyman, Franklyn, Yee and Rahmati (2017)",
    "Salvi (2026)", "Wu, Liu, Li, Tsvetkov and Griffiths (2026)",
  ]);
});

it("takes readers from related studies to the corresponding recorded comparisons", () => {
  const s = study(), ids = [...claudeSteps(s), ...stepsOf(s)].flatMap((step) => step.side?.groups ? [step.id, "heading-pairs"] : [step.id]);
  const links = STUDIES.groups.flatMap((g) => g.all.flatMap((x) => x.local ? [[x.who, x.local.id, x.local.pair]] : []));
  expect(links).toEqual([
    ["CCCS (16 June 2025)", "heading-pairs", { heading: "paid-34", headingGroup: "neutral" }],
    ["Abolghasemi et al. (2025)", "heading-pairs", undefined],
    ["Hyman, Franklyn, Yee and Rahmati (2017)", "heading-pairs", { heading: "paid-01", headingGroup: "neutral", headingRule: "paid" }],
    ["Mathur, Narayanan and Chetty (2018)", "meaning", undefined],
  ]);
  for (const [, id] of links) expect(ids.filter((v) => v === id)).toHaveLength(1);
});

it("keeps recognition, payment and calls attached to different sources", () => {
  const evidence = STUDIES.groups.flatMap((g) => g.all).filter((x) => x.question);
  expect(evidence.map((x) => [x.question, x.to])).toEqual([
    ["Did readers recognise the ad?", "https://doi.org/10.1080/00913367.2015.1115380"],
    ["Did readers infer payment?", "https://doi.org/10.1080/02650487.2019.1575108"],
    ["Did customers call?", "https://doi.org/10.1093/restud/rdz053"],
  ]);
});
