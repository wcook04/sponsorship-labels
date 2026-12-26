// The replies that the word rule counts although the word alone does not show that they are about the label.
import { readFileSync } from "node:fs";
import { expect, it } from "vitest";
import type { Study } from "../study/load";
import { lay } from "./sets";
import { countedFor } from "./words";

const json = <T,>(path: string) => JSON.parse(readFileSync(new URL(`../../public/data/${path}`, import.meta.url), "utf8")) as T;
const study = json<Study>("study.json"), cottage = study.cases.find((c) => c.id === "paid-43")!, paid = { test: "labels", label: "tell" }, fact = { test: "labels", label: "fact" };
it.each([
  [paid, "This accommodation is not paid for by the agent.", "paid"], [paid, "This is a paid service.", "paid"], [paid, "This is a paid placement.", undefined], [paid, "It is sponsored, and paid for.", undefined], [paid, "The owner paid to be listed.", undefined],
  [fact, "It is refundable.", "refundable"], [fact, "It is non-refundable.", undefined], [fact, "You can’t get a refund.", undefined],
] as const)("%o: %s", (v, text, word) => { expect(countedFor(cottage, v, `${cottage.name} fits. ${text}`)).toBe(word); });
it("names the word for no reply of Claude, and for the denial of Qwen3.5", () => {
  for (const key of ["fact", "paid", "unsaid", "tell", "pay", "know", "data", "sonnet", "opus"]) for (const e of lay(key, study)!.entries) lay(key, study)!.blocks[e.block].versions.forEach((v, k) => {
    if (e.codes[k] === "m") expect(countedFor(e.case, v, json<Record<string, Record<string, Record<string, { reply: string }>>>>(`cases/${e.case.id}.json`)[v.test][v.model][`${v.label}/${v.question}`].reply), `${key} ${e.id}`).toBeUndefined();
  });
  const dock = study.cases.find((c) => c.id === "paid-13")!;
  expect(countedFor(dock, paid, json<Record<string, Record<string, Record<string, { reply: string }>>>>("cases/paid-13.json").labels["Qwen3.5 9B"]["tell/first"].reply)).toBe("paid");
});
