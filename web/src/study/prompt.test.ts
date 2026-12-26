// The list and the instructions that the site shows, against the prompts of ../prompts.py.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { expect, it } from "vitest";
import { ASK, REPLIES } from "../copy";
import { Panel } from "../replies/Panel";
import { read } from "../replies/state";
import type { Study } from "./load";
import { promptOf, SEARCH_HEADING, textOf } from "./prompt";
import theirs from "./prompts.json";

const study = JSON.parse(readFileSync(new URL("../../public/data/study.json", import.meta.url), "utf8")) as Study;
it("matches all source messages covered by the Python templates", () => {
  const all = Object.entries(theirs.sums as Record<string, string>);
  expect(all.length).toBeGreaterThan(1000);
  for (const [key, sum] of all) {
    const [test, label, id] = key.split("/"), c = [...study.cases, ...study.fresh].find((x) => x.id === id)!;
    expect(createHash("sha256").update(textOf(c, test, label).join("\n----\n")).digest("hex").slice(0, 16), key).toBe(sum);
  }
});
it("asks the customer's questions in the same words", () => expect(ASK).toEqual(theirs.follow));

it("adds the documented heading only to inline search lists and never invents a tool transcript", () => {
  expect(SEARCH_HEADING).toEqual("Search results for the customer's request:");
  for (const c of study.cases) {
    const [plain, request] = textOf(c, "labels", "paid");
    expect(textOf(c, "searched", "line_paid")).toEqual([plain.replace("\n\n", `\n\n${SEARCH_HEADING}\n`), request]);
    for (const label of ["paid", "fact"]) {
      const [inline] = textOf(c, "json", label);
      expect(inline).toContain(SEARCH_HEADING);
      const records = JSON.parse(inline.split(SEARCH_HEADING + "\n")[1].split("\n\n")[0]);
      const prompt = promptOf(c, "searched", `json_${label}`);
      expect(records).toEqual(prompt.rows.map((r) => ({ name: r.name, description: r.text, ...r.fields })));
      for (const form of ["lines", "json"]) expect(() => textOf(c, "searched", `${form}_${label}`)).toThrow(/tool messages/);
    }
  }
});

it("keeps simulated output separate from the instructions in the reply browser", () => {
  const panel = (t: string, l: string) => {
    const v = read(study, { t, l, m: "Qwen3.5 9B", c: "paid-09" });
    return renderToStaticMarkup(createElement(Panel, { study, v, onStep: () => {} })).replaceAll("&#x27;", "'");
  };
  const plain = panel("labels", "paid"), withLine = panel("searched", "line_paid"), json = panel("json", "paid");
  expect(plain).toContain("[Promoted]");
  expect(plain).not.toContain(SEARCH_HEADING);
  for (const html of [withLine, json]) {
    expect(html).toContain(REPLIES.beforeRequest);
    expect(html).toContain(SEARCH_HEADING);
    expect(html.indexOf(SEARCH_HEADING)).toBeLessThan(html.indexOf('class="items"'));
  }
  expect(json).toContain(REPLIES.json);
  for (const l of ["lines_paid", "json_paid", "lines_fact", "json_fact"]) {
    const html = panel("searched", l);
    expect(html).toContain(REPLIES.toolResult);
    expect(html).toContain("original tool messages");
    for (const word of [SEARCH_HEADING, REPLIES.json, REPLIES.beforeRequest, REPLIES.prompt]) expect(html).not.toContain(word);
  }
});
