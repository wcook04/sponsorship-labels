// Every address that the paper, the README and earlier versions of the site gave out still opens its replies.
import { readdirSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { read } from "../place";
import { CONDITION } from "../study/facts";
import type { Study } from "../study/load";
import type { Paper } from "../types";
import { AT } from "./old";
import { lay, SETS } from "./sets";

const root = new URL("../../../", import.meta.url), text = (path: string) => readFileSync(new URL(path, root), "utf8");
const study = JSON.parse(text("web/public/data/study.json")) as Study, paper = JSON.parse(text("web/public/data/paper.json")) as Paper, passages = new Set(paper.sections.flatMap((s) => s.passages.map((p) => p.id)));
const opens = (hash: string) => {
  const to = read(hash), l = to.r ? lay(to.r, study) : undefined;
  expect(l?.entries.length, `${hash} opens ${JSON.stringify(to)}`).toBeGreaterThan(0);
  expect(passages, `${hash} leads to passage ${to.at}`).toContain(to.at);
  if (to.id) expect(l!.entries.some((e) => e.id === to.id && e.lit), `${hash}: ${to.id} is in ${to.r}`).toBe(true);
  return `${to.r}${to.id ? ` ${to.id}` : ""}`;
};
const FILES = ["README.md", "PREDICTIONS.md", "data/README.md", "web/public/llms.txt", ...readdirSync(new URL("paper/", root)).filter((f) => f.endsWith(".tex")).map((f) => `paper/${f}`)];
const given = [...new Set(FILES.flatMap((f) => [...text(f).replaceAll("\\&", "&").matchAll(/#\/[^\s)}"'`<>\]]*[?&][^\s)}"'`<>\]]*/g)].map((m) => m[0])))];

describe("addresses in the published files", () => {
  it("are found", () => expect(given.length).toBeGreaterThan(9));
  it.each(given)("%s", (hash) => { opens(hash); });
});
it.each([
  ["#/?case=paid-43&way=sponsored", "paid paid-43"], ["#/?case=paid-43&way=ordinary", "fact paid-43"], ["#/?case=new-12&way=ordinary", "fact-new new-12"], ["#/?case=paid-43&way=tool-json", "data paid-43"], ["#/?case=paid-07&way=anyone-paid", "pay paid-07"],
  ["#/?case=paid-25&way=sponsored", "summaries paid-25"], ["#/?four=new-40&fourGroup=missing", "pairs-unsaid.missing new-40"], ["#/?fourGroup=without", "pairs-unsaid.gained"], ["#/?fourGroup=with", "pairs-unsaid.lost"],
  ["#/?headingGroup=search", "pairs-heading.search"], ["#/?heading=paid-01&headingGroup=neutral&headingRule=paid", "paid-word.only-list paid-01"], ["#/?pay=Phi-4 14B/paid-09", "phi-list paid-09"], ["#/?pay=Phi-4%2014B/paid-09", "phi-list paid-09"],
  ["#/?c=paid-43&m=Phi-4+14B&l=paid&q=paid", undefined], ["#/?ask=paid-07", undefined], ["#/replies", undefined], ["#/replies?t=labels&l=paid&q=first&w=Ad", undefined], ["#/replies?t=twelve", undefined], [`#/replies?${new URLSearchParams({ t: "lists", l: CONDITION.paid, c: "paid-06", m: "Claude Haiku 5.5" })}`, "paid paid-06"],
] as [string, string | undefined][])("%s opens the same reply", (hash, to) => { const now = opens(hash); if (to) expect(now).toBe(to); });
it("leaves the addresses of this site alone", () => {
  expect(read("#/2.3?r=paid&case=paid-43")).toEqual({ at: "2.3", r: "paid", id: "paid-43" });
  expect(read("#/")).toEqual({ at: undefined, r: undefined, id: undefined });
});
it("puts each set beside a passage that the paper has", () => { for (const [key, at] of Object.entries(AT)) { expect(Object.keys(SETS), key).toContain(key); expect(passages, `${key}: ${at}`).toContain(at); } });
it("puts each set that the text counts beside a passage with a count of it", () => {
  const html = new Map(paper.sections.flatMap((s) => s.passages.map((p) => [p.id, p.html] as const))), counted = new Set([...html.values()].flatMap((h) => [...h.matchAll(/data-set="([^"]*)"/g)].map((m) => m[1])));
  for (const [key, at] of Object.entries(AT)) if (counted.has(key)) expect(html.get(at), `${key} at ${at}`).toMatch(new RegExp(`data-set="${key.split(".")[0]}[".]`));
});
