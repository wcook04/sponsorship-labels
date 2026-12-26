// What is chosen on the first screen, read from the address: the version of the test, and the case. The case says which set of cases is shown.
import { choose, type Query } from "../router";
import { codesOf, testOf, type Study } from "../study/load";
import { COMPARED } from "../study/lists";
import type { Case } from "../study/score";

export const OPENS = "paid-43";
export type Version = (typeof COMPARED)[number];
export interface Shown {
  model: string; way: Version; ways: Version[]; at: number;
  /** The set of cases: "lists" for the first ones, "new" for those written afterwards. */
  test: "lists" | "new"; cases: Case[]; codes: string;
  /** The letters of a version for this set; undefined where the version was not run on it. */
  line(w: Version): string | undefined;
}
export function read(s: Study, q: Query): Shown | undefined {
  const model = testOf(s, "lists")?.models[0], ways = COMPARED.filter((w) => model && codesOf(s, "lists", model, w.id));
  if (!model || !ways.length) return undefined;
  const test = s.fresh.some((c) => c.id === q.case) && codesOf(s, "new", model, ways[0].id) ? "new" as const : "lists" as const, cases = test === "new" ? s.fresh : s.cases;
  const line = (w: Version) => codesOf(s, test, model, w.id), way = ways.find((w) => w.key === q.way && line(w)) ?? ways[0], find = (id?: string) => cases.findIndex((c) => c.id === id);
  return { model, way, ways, test, cases, line, at: [find(q.case), find(OPENS), 0].find((i) => i >= 0)!, codes: line(way)! };
}
export function write(q: Query, now: Shown, next: { way?: string; at?: number; cases?: Case[] }): void {
  const way = next.way ?? now.way.key, id = (next.cases ?? now.cases)[next.at ?? now.at].id;
  choose({ view: "front", q: { ...q, section: q.four || q.fourGroup || q.heading || q.headingGroup || q.headingRule || q.c || q.m || q.l || q.q ? "opening" : undefined, way: way === COMPARED[0].key ? undefined : way, case: id === OPENS ? undefined : id } });
}
