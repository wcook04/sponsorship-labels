// The links in the paper's text: each leads to a passage that exists, and each count opens a set of replies with that count.
import { existsSync, readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { countOf, SETS } from "../evidence/sets";
import type { Study } from "../study/load";
import type { Paper } from "../types";

const file = (path: string) => new URL(`../../public/${path}`, import.meta.url);
const paper = JSON.parse(readFileSync(file("data/paper.json"), "utf8")) as Paper;
const study = JSON.parse(readFileSync(file("data/study.json"), "utf8")) as Study;
const passages = paper.sections.flatMap((s) => s.passages), ids = new Set(passages.map((p) => p.id));
const attr = (tag: string, name: string) => new RegExp(` ${name}="([^"]*)"`).exec(tag)?.[1].replaceAll("&amp;", "&");
const links = passages.flatMap((p) => [...p.html.matchAll(/(<a [^>]*>)(.*?)<\/a>/g)].map(([, tag, inner]) => ({ at: p.id, tag, words: inner.replace(/<[^>]*>/g, "") })));
const counts = links.map((l) => ({ ...l, key: attr(l.tag, "data-set"), id: attr(l.tag, "data-case") })).filter((l): l is typeof l & { key: string } => !!l.key);

describe("paper.json", () => {
  it("has each passage once, with its page of the PDF", () => {
    expect(ids.size).toBe(passages.length);
    for (const p of passages) expect(p.page, p.id).toBeGreaterThan(0);
  });
  it("leads to passages and files that exist", () => {
    for (const { at, tag, words } of links) {
      const href = attr(tag, "href")!, where = `${at}, “${words}”: ${href}`;
      if (href.startsWith("#/")) expect(ids.has(href.slice(2).split("?")[0]), where).toBe(true);
      else if (href.startsWith("./")) expect(existsSync(file(href.slice(2).split("#")[0])), where).toBe(true);
      else expect(href, where).toMatch(/^https:\/\//);
    }
  });
  it("opens the replies beside the passage that holds the count", () => {
    expect(counts.length).toBeGreaterThan(0);
    for (const { at, tag, key, id } of counts) {
      expect(attr(tag, "href")).toBe(`#/${at}?r=${key}${id ? `&case=${id}` : ""}`);
      if (id) expect(existsSync(file(`data/cases/${id}.json`)), id).toBe(true);
    }
  });
});

describe("the counts in the text", () => {
  const WORDS: Record<string, string> = { one: "1", five: "5" };
  const numbers = (s: string) => (s.toLowerCase().match(/\d+|\b(?:one|five)\b/g) ?? []).map((n) => WORDS[n] ?? n);
  it.each([...new Set(counts.map((l) => l.key))])("%s is a set of replies, or a part of one, with the number in the text", (key) => {
    expect(SETS[key] ?? SETS[key.split(".")[0]], key).toBeDefined();
    const count = numbers(countOf(key, study));
    expect(count.length, `countOf("${key}")`).toBeGreaterThan(0);
    for (const { at, words } of counts.filter((l) => l.key === key)) {
      const here = numbers(words), where = `${at}, “${words}” and countOf("${key}") = ${countOf(key, study)}`;
      // “every reply” is all of them. “23 of 60” is the whole count. “20” or “21 of those 31” names one of its numbers first.
      if (/^every /.test(words)) expect(count[0], where).toBe(count.at(-1));
      else if (/^\d+ of \d+$/.test(words) && count.length > 1) expect(here, where).toEqual(count);
      else if (here.length) expect(count, where).toContain(here[0]);
    }
  });
});
