// The notes: every passage has them, their words stand in it, and what they lead to is there.
import { existsSync, readFileSync } from "node:fs";
import { expect, test } from "vitest";
import { isIn, lay, setOf } from "../evidence/sets";
import { DRAWINGS } from "../figures";
import type { Study } from "../study/load";
import type { Paper } from "../types";
import { citedIn, CONTEXT, GUIDES, WORKS } from "./context";
import { runs } from "./mark";
import { TOPICS } from "./topics";

const json = (name: string) => JSON.parse(readFileSync(new URL(`../../public/data/${name}.json`, import.meta.url), "utf8"));
const paper: Paper = json("paper"), study: Study = json("study"), passages = paper.sections.flatMap((s) => s.passages);
const count = (html: string) => html.replace(/<[^>]+>/g, "").trim().split(/\s+/).length;
const opened = passages.flatMap(({ id }) => { const c = CONTEXT[id]; return c ? [...c.points, ...(c.rows ?? [])].flatMap((x) => (x.opens ? [{ at: id, ...x.opens }] : [])).concat(c.replies ? [{ at: id, set: c.replies }] : []) : []; });

test("every passage has notes, and nothing else does", () => {
  expect(Object.keys(CONTEXT).sort()).toEqual(passages.map((p) => p.id).sort());
  expect(Object.keys(WORKS).sort()).toEqual(passages.filter((p) => p.kind === "ref").map((p) => p.id).sort());
  for (const p of passages) for (const x of citedIn(p)) expect(WORKS[x], `${p.id} cites ${x}`).toBeDefined();
});
test("a topic is one of the list, and every topic is used", () => {
  const used = new Set(Object.values(CONTEXT).map((c) => c.topic));
  expect([...used].sort()).toEqual(TOPICS.map((t) => t.id).sort());
});
test.each(passages.map((p) => [p.id, p] as const))("%s: the points are few and short, and their words stand in the passage once", (id, p) => {
  const { points, rows = [] } = CONTEXT[id];
  const guide = GUIDES[id], open = points.reduce((n, x) => n + count(`${x.lead} ${x.text}`), 0);
  // A figure or a table has a guide in place of points.
  expect(!!guide).toBe(p.kind === "figure" || p.kind === "table"); expect(points.length > 0).toBe(!guide); expect(points.length).toBeLessThan(4); expect(rows.length).toBeLessThan(4);
  expect(open, "words that are open at first").toBeLessThanOrEqual(95);
  for (const x of points) {
    expect(count(`${x.lead} ${x.text}`), x.lead).toBeLessThanOrEqual(48);
    if (x.words) expect(runs(p.html, x.words).length, `“${x.words}”`).toBeGreaterThan(0);
  }
  for (const r of rows) {
    expect(r.q.endsWith("?"), r.q).toBe(true);
    expect(!!(r.html || r.quote || r.drawing || r.sums), r.q).toBe(true);
    if (r.drawing) expect(DRAWINGS[r.drawing], r.drawing).toBeDefined();
  }
  for (const s of [...points, ...rows].flatMap((x) => (x.source ? [x.source] : []))) { expect(/^https:\/\//.test(s.to) || existsSync(new URL(`../../public/${s.to.split("#")[0]}`, import.meta.url)), s.to).toBe(true); expect(s.title && s.who && s.for).toBeTruthy(); }
});
test("a guide has three to five short steps", () => {
  for (const [id, steps] of Object.entries(GUIDES)) {
    expect(steps.length, id).toBeGreaterThan(2); expect(steps.length, id).toBeLessThan(6);
    expect(steps.reduce((n, s) => n + count(`${s.lead} ${s.text}`), 0), id).toBeLessThanOrEqual(135);
    for (const s of steps) { expect(count(`${s.lead} ${s.text}`), s.lead).toBeLessThanOrEqual(38); expect(s.show, s.lead).toMatch(/^[a-z0-9 .-]+$/); }
  }
});
test("a link in a note leads to a place in the paper", () => {
  const places = new Set([...passages.map((p) => p.id), ...paper.sections.flatMap((s) => [s.id, `s${s.id}`])]);
  for (const [id, c] of Object.entries(CONTEXT)) for (const m of JSON.stringify(c).matchAll(/href=\\"#\/([^\\"?]+)/g)) expect(places, `${id}: ${m[1]}`).toContain(m[1]);
});
/** Recorded words keep their straight marks here. The page sets them curly. */
const own = (key: string, value: unknown) => (key === "quote" ? (value as { by: string }).by : value);
test("no dash, straight quotation mark or double space", () => {
  for (const [id, c] of [...Object.entries(CONTEXT), ...Object.entries(WORKS)]) expect(JSON.stringify(c, own).match(/[—–]| {2}|[a-z]'[a-z]/g)?.filter((x) => x !== "–"), id).toBeFalsy();
});
test("everything a note opens is a set with that case in it", () => {
  expect(opened.length).toBeGreaterThan(30);
  for (const { at, set, id } of opened) {
    expect(setOf(set), `${at}: ${set}`).toBeDefined();
    const laid = lay(set, study)!;
    expect(laid.entries.length, `${at}: ${set}`).toBeGreaterThan(0);
    if (id) { const e = laid.entries.find((x) => x.id === id || x.case.id === id); expect(e, `${at}: ${set} ${id}`).toBeDefined(); expect(e!.counted || isIn(laid, e!), `${at}: ${set} ${id} is not in the count`).toBe(true); }
  }
});
