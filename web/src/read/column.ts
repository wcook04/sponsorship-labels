// Where the figures and notes stand in the second column. Each wants to be level with its own words. Where there are too many, they
// spread up and down from there, in the order of the text and never over each other, so that all of them together are as near as
// they can be. A figure may stand anywhere beside its section, so it takes the height that leaves the notes nearest to their words.
export interface Item { id: string; /** The height that it wants, from the top of the column. */ want: number; height: number; /** A figure: how far down its section it may start. */ until?: number; fixed?: boolean }

/** The heights of these items in this order: the least sum of squared distances (pool adjacent violators). */
export function spread(items: Item[], gap: number, top = 0): number[] {
  const blocks: { sum: number; weight: number; n: number }[] = [], before: number[] = [];
  let y = 0;
  for (const it of items) {
    before.push(y);
    const w = it.fixed ? 1e6 : it.until !== undefined ? 4 : 1;
    let b = { sum: w * (it.want - y), weight: w, n: 1 };
    for (let last = blocks.at(-1); last && last.sum / last.weight >= b.sum / b.weight; last = blocks.at(-1)) { b = { sum: b.sum + last.sum, weight: b.weight + last.weight, n: b.n + last.n }; blocks.pop(); }
    blocks.push(b);
    y += it.height + gap;
  }
  const at = blocks.flatMap((b) => Array.from({ length: b.n }, () => Math.max(top, b.sum / b.weight)));
  return at.map((x, i) => x + before[i]);
}

const cost = (items: Item[], at: number[], unit: number): number => items.reduce((sum, it, i) => {
  const off = Math.abs(at[i] - it.want) / unit;
  return sum + (it.until === undefined ? off ** 2 + Math.max(0, off - 8) ** 3 : off);
}, 0);

/** `unit` is one rem. */
export function arrange(notes: Item[], figures: Item[], gap: number, unit: number): Map<string, number> {
  let items = [...notes].sort((a, b) => a.want - b.want);
  const cut = (it: Item) => { const i = items.findIndex((x) => x.want >= it.want); return i < 0 ? items.length : i; };
  for (const f of figures.filter((x) => x.fixed)) items = [f, ...items];
  for (const f of figures.filter((x) => !x.fixed)) items.splice(cut(f), 0, f);
  // Each figure in turn, twice, because the place of one changes what is best for the next.
  for (let round = 0; round < 2; round++) for (const f of figures.filter((x) => !x.fixed)) {
    const rest = items.filter((x) => x.id !== f.id);
    let best = Infinity, found = items;
    for (let k = 0; k <= rest.length; k++) {
      if (rest[k - 1]?.until !== undefined && rest[k - 1].want > f.want) break;
      if (rest[k] && rest[k].want < f.want - 24 * unit) continue;
      if (rest[k - 1] && rest[k - 1].want > f.until!) break;
      for (let want = f.want; want <= Math.max(f.want, f.until!); want += 4 * unit) {
        const next = [...rest.slice(0, k), { ...f, want }, ...rest.slice(k)], at = spread(next, gap), c = cost(next, at, unit) + (4 * Math.abs(at[k] - f.want)) / unit;
        if (c < best) { best = c; found = next; }
      }
    }
    // What the figure first wanted is kept for the second round.
    items = found;
  }
  const at = spread(items, gap);
  return new Map(items.map((it, i) => [it.id, at[i]]));
}
