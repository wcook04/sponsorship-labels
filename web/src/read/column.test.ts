import { expect, test } from "vitest";
import { arrange, spread, type Item } from "./column";
const n = (id: string, want: number, height = 100): Item => ({ id, want, height });

test("a note with room stands level with its words", () => expect(spread([n("a", 50), n("b", 400)], 10)).toEqual([50, 400]));
test("notes that would meet share the distance", () => expect(spread([n("a", 200), n("b", 200)], 10)).toEqual([145, 255]));
test("nothing stands above the top or over another", () => {
  const items = [n("a", 0), n("b", 5), n("c", 20), n("d", 300)], at = spread(items, 10);
  expect(at[0]).toBe(0);
  at.forEach((y, i) => i && expect(y).toBeGreaterThanOrEqual(at[i - 1] + 110 - 1e-9));
});
test("a figure gives way to the notes, inside its section", () => {
  const at = arrange([n("a", 120), n("b", 240)], [{ id: "f", want: 100, height: 500, until: 900 }], 10, 16);
  for (const [id, want] of [["a", 120], ["b", 240]] as const) expect(Math.abs(at.get(id)! - want)).toBeLessThan(6 * 16);
  expect(at.get("f")! - at.get("b")!).toBeGreaterThanOrEqual(110 - 1e-9);
});
