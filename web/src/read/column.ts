// Where the figures and notes stand in the second column. Each wants to be level with its own words, and a figure with the passage
// that discusses it. Where there are too many, they spread up and down from there, in the order of the text and never over each other,
// so that all of them together are as near as they can be. A figure may stand anywhere beside its section.
export interface Item { id: string; /** The height that it wants, from the top of the column. */ want: number; height: number; /** A figure: where its section begins, and how far down it may start. */ within?: [from: number, until: number]; fixed?: boolean }

/** The heights of these items in this order: the least sum of squared distances (pool adjacent violators), between `top` and `bottom`. */
export function spread(items: Item[], gap: number, top = 0, bottom = Infinity): number[] {
  const blocks: { sum: number; weight: number; n: number }[] = [], before: number[] = [];
  let y = 0;
  for (const it of items) {
    before.push(y);
    const w = it.fixed ? 1e6 : it.within ? 4 : 1;
    let b = { sum: w * (it.want - y), weight: w, n: 1 };
    for (let last = blocks.at(-1); last && last.sum / last.weight >= b.sum / b.weight; last = blocks.at(-1)) { b = { sum: b.sum + last.sum, weight: b.weight + last.weight, n: b.n + last.n }; blocks.pop(); }
    blocks.push(b);
    y += it.height + gap;
  }
  // Too many for the room between go past the bottom, and never past the top.
  const most = Math.max(top, bottom - (y - gap));
  const at = blocks.flatMap((b) => Array.from({ length: b.n }, () => Math.min(most, Math.max(top, b.sum / b.weight))));
  return at.map((x, i) => x + before[i]);
}

/** What the distances cost, in rem. A few rem do not matter for a figure, which is tall. */
const cost = (items: Item[], at: number[], wants: Map<string, number>, unit: number): number => items.reduce((sum, it, i) => {
  const off = Math.max(0, Math.abs(at[i] - wants.get(it.id)!) / unit - (it.within ? 3 : 0));
  return sum + off ** 2 + Math.max(0, off - 8) ** 3;
}, 0);

/** `unit` is one rem. */
export function arrange(notes: Item[], figures: Item[], gap: number, unit: number, top = 0, bottom = Infinity): Map<string, number> {
  let items = [...notes].sort((a, b) => a.want - b.want);
  const wants = new Map([...notes, ...figures].map((x) => [x.id, x.want])), free = figures.filter((x) => !x.fixed);
  for (const f of figures.filter((x) => x.fixed)) items = [f, ...items];
  for (const f of free) { const i = items.findIndex((x) => x.want >= f.want); items.splice(i < 0 ? items.length : i, 0, f); }
  // Each figure in turn, twice, because the place of one changes what is best for the next.
  for (let round = 0; round < 2; round++) for (const f of free) {
    const rest = items.filter((x) => x.id !== f.id), [from, until] = f.within!, order = figures.indexOf(f);
    let best = Infinity, found = items;
    for (let k = 0; k <= rest.length; k++) {
      // The figures keep their order.
      if (rest.slice(0, k).some((x) => figures.findIndex((y) => y.id === x.id) > order)) break;
      if (rest.slice(k).some((x) => { const n = figures.findIndex((y) => y.id === x.id); return n >= 0 && n < order; })) continue;
      for (let want = from; ; want = Math.min(until, want + 3 * unit)) {
        const next = [...rest.slice(0, k), { ...f, want }, ...rest.slice(k)], c = cost(next, spread(next, gap, top, bottom), wants, unit);
        if (c < best) { best = c; found = next; }
        if (want >= until) break;
      }
    }
    items = found;
  }
  const at = spread(items, gap, top, bottom);
  return new Map(items.map((it, i) => [it.id, at[i]]));
}
