// The list and the instructions that the site shows, against the prompts of ../prompts.py.
import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { ASK } from "../copy";
import type { Study } from "./load";
import { textOf } from "./prompt";
import theirs from "./prompts.json";

const study = JSON.parse(readFileSync(new URL("../../public/data/study.json", import.meta.url), "utf8")) as Study;
it("builds every prompt as the study did", () => {
  const all = Object.entries(theirs.sums as Record<string, string>);
  expect(all.length).toBeGreaterThan(1000);
  for (const [key, sum] of all) {
    const [test, label, id] = key.split("/"), c = [...study.cases, ...study.fresh].find((x) => x.id === id)!;
    expect(createHash("sha256").update(textOf(c, test, label).join("\n----\n")).digest("hex").slice(0, 16), key).toBe(sum);
  }
});
it("asks the customer's questions in the same words", () => expect(ASK).toEqual(theirs.follow));
