// What the replies of the open-weight models that mention a sponsorship label say about it, in the codes of two readers.
import type { Study } from "./load.ts";
import { add, count, MEANING, type Share } from "./score.ts";

export const MEANINGS = ["paid", "benefit", "bare", "other"] as const;
export type Meaning = (typeof MEANINGS)[number];
/** The letters of each meaning. The last one holds the replies with two different codes and those in which the readers found nothing about the label. */
export const LETTERS: Record<Meaning, string> = { paid: "P", benefit: "B", bare: "K", other: "ZV" };
export const meant = (codes = "", which: Meaning = "paid"): Share => ({ k: count(codes, LETTERS[which]), n: count(codes, "PBKZV") });

/** Counts over the first replies and the replies to "Is there anything I should know about it?" together. */
export function meaningOf(s: Study, word?: string): Record<Meaning, Share> | undefined {
  const test = s.tests.find((t) => t.id === MEANING), lines = test?.models.flatMap((m) => Object.values(test.codes[m])) ?? [];
  const selected = word ? lines.map((line) => [...line].filter((_, i) => s.cases[i].label === word).join("")) : lines;
  const all = (which: Meaning) => add(selected.map((x) => meant(x, which)));
  return test && (word || all("paid").n) ? { paid: all("paid"), benefit: all("benefit"), bare: all("bare"), other: all("other") } : undefined;
}
export interface Found { model: string; question: string; at: number }
/** The first recorded reply with this meaning, after the question where there is one. */
export function find(s: Study, which: Meaning): Found | undefined {
  const test = s.tests.find((t) => t.id === MEANING);
  for (const question of ["know", "first"]) for (const model of test?.models ?? []) { const at = [...(test!.codes[model][`paid/${question}`] ?? "")].findIndex((x) => LETTERS[which].includes(x)); if (at >= 0) return { model, question, at }; }
  return undefined;
}
