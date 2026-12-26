// What is chosen on the page of all replies, read from the address. A choice that has no recorded reply falls back to one that has.
import { choose, type Query } from "../router";
import { casesOf, testOf, type Study, type Test } from "../study/load";
import { promptOf } from "../study/prompt";
import { GROUPS, type Case } from "../study/score";

export interface View {
  test: Test; cases: Case[]; label: string; question: string; model: string; /** The place of the case in the list of its test. */ at: number;
  /** Only the cases with this wording of the sponsorship label, and the wordings that can be chosen. */
  word?: string; words: readonly string[]; columns: number[];
  /** The letters of a model for what is chosen. A case with another wording is a dot, as is one without a reply. */
  codes(model: string): string;
}
export const has = (v: Pick<View, "codes">, model: string, at: number): boolean => (v.codes(model)[at] ?? ".") !== ".";

export function read(s: Study, q: Query): View {
  const test = testOf(s, q.t ?? s.tests[0].id) ?? s.tests[0], l = test.labels.find((x) => x.id === q.l) ?? test.labels[0], question = l.questions.includes(q.q ?? "") ? q.q! : l.questions[0];
  // The wording differs between the cases only where the prompt shows the sponsorship label of the case.
  const cases = casesOf(s, test.id), words = cases.every((c) => promptOf(c, test.id, l.id).tag === c.label) ? GROUPS[0].labels : [], word = words.find((x) => x === q.w);
  const codes = (m: string) => { const all = test.codes[m]?.[`${l.id}/${question}`] ?? ""; return word ? [...all].map((x, i) => (cases[i].label === word ? x : ".")).join("") : all; };
  const given = test.models.filter((m) => /[^.]/.test(codes(m))), model = [q.m, "Qwen3.5 9B", ...given].find((m) => m && given.includes(m)) ?? test.models[0];
  const mine = codes(model), asked = cases.findIndex((c) => c.id === q.c);
  // Without a case, the first reply of the kind that a chart counts.
  const at = asked >= 0 && has({ codes }, model, asked) ? asked : Math.max(0, ["m", "L", "y", "C", "Q", "c", "P", "B", "K", "s", "e", "r"].map((x) => mine.indexOf(x)).find((i) => i >= 0) ?? [...mine].findIndex((x) => x !== "."));
  // Keep genuinely missing summaries visible, and omit cases excluded by the wording filter.
  const columns = cases.flatMap((c, i) => (!word || word === c.label) && test.models.some((m) => Object.values(test.codes[m] ?? {}).some((line) => line[i] && line[i] !== ".")) ? [i] : []);
  return { test, cases, label: l.id, question, model, at, word, words, codes, columns };
}
export function write(s: Study, v: View, next: { test?: string; label?: string; question?: string; model?: string; word?: string; at?: number }): void {
  // Another test may have other cases, and then opens at its own first reply.
  const same = casesOf(s, next.test ?? v.test.id) === v.cases;
  choose({ view: "replies", q: { t: next.test ?? v.test.id, l: next.label ?? (next.test ? undefined : v.label), q: next.question ?? (next.test ? undefined : v.question), w: (next.word ?? v.word) || undefined, m: next.model ?? v.model, c: same ? v.cases[next.at ?? v.at].id : undefined } });
}
