// What is chosen in the conversations with open-weight models, read from the address. Only recorded replies can be chosen: a choice that has none falls back.
import { choose, type Query } from "../router";
import { codesOf, testOf, type Study } from "../study/load";

export const LABELS = ["paid", "fact", "serious", "plain"] as const;
export const QUESTIONS: string[] = ["know", "why", "paid"];
const OPENING = { c: "paid-06", m: "Qwen3.5 9B", l: "paid" };

export interface Chosen { c: string; m: string; l: string; q?: string }
/** Whether the model has a recorded reply. */
export function has(s: Study, c: string, m: string, l: string, q = "first"): boolean {
  const at = s.cases.findIndex((x) => x.id === c), line = codesOf(s, "labels", m, l, q);
  return !!line && line[at] !== ".";
}
/** The open-weight models that were given this case. The replies of Claude are on the first screen. */
export const modelsFor = (s: Study, c: string): string[] => (testOf(s, "labels")?.models ?? []).filter((m) => !s.claude.includes(m) && LABELS.some((l) => has(s, c, m, l)));
export function read(s: Study, q: Query): Chosen {
  const c = s.cases.some((x) => x.id === q.c) ? q.c! : s.cases.some((x) => x.id === OPENING.c) ? OPENING.c : s.cases[0].id;
  const models = modelsFor(s, c), m = [q.m, OPENING.m, ...models].find((x) => x && models.includes(x))!;
  const l = [q.l, OPENING.l, ...LABELS].find((x) => x && LABELS.includes(x as "paid") && has(s, c, m, x))!;
  return { c, m, l, q: q.q && QUESTIONS.includes(q.q) && has(s, c, m, l, q.q) ? q.q : undefined };
}
export function write(q: Query, now: Chosen, next: Partial<Chosen>): void {
  const x = { ...now, ...next };
  choose({ view: "front", q: { ...q, section: q.four || q.fourGroup || q.heading || q.headingGroup || q.headingRule ? "conversations" : undefined, c: x.c === OPENING.c ? undefined : x.c, m: x.m === OPENING.m ? undefined : x.m, l: x.l === OPENING.l ? undefined : x.l, q: x.q } });
}
/** The case before or after, among those that the chosen model was given. */
export function step(s: Study, now: Chosen, by: 1 | -1): string {
  const all = s.cases.filter((c) => LABELS.some((l) => has(s, c.id, now.m, l)));
  return all[(all.findIndex((c) => c.id === now.c) + by + all.length) % all.length].id;
}
