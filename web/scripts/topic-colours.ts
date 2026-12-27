// The colours of the topics, written to src/styles/topics.css:  node scripts/topic-colours.ts   (--check fails when the file differs)
// The colour space, the simulation of colour blindness, the distances and the floors are those of the readers that share palette.ts.
// Its own layout spaces hues evenly round the circle. Here orange stands for a sponsorship label and blue for a restriction in every
// figure and count, so the hues are searched in the two arcs between them, and both colours count as neighbours to keep away from.
import { readFileSync, writeFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { FAMILIES, TOPICS } from "../src/read/topics.ts";
import { deltaE2000, FAMILY_FLOOR, groundContrast, hexToLinear, linearToOklab, MIN_CONTRAST, oklabToLinear, oklch, seen, SHADE_FLOOR, VISION_NAMES, type ThemeName, type Vec } from "./palette.ts";

const FILE = fileURLToPath(new URL("../src/styles/topics.css", import.meta.url));
const FIXED: Record<ThemeName, string[]> = { light: ["#b3500c", "#174cb0"], dark: ["#de7a3a", "#6b96f0"] };
/** The arcs that hold neither orange nor blue, and where each family looks for its hue. Olive, whose wash is dull on warm paper, goes to the shortest. */
const ARCS = [[112, 236], [286, 384]] as const, NEAR: Record<string, number> = { labels: 186, method: 10, reasoning: 304, prompt: 150, payment: 341, others: 226, advice: 120 }, REACH = 15, CHROMA = 0.14, SHADE = 0.14;
const inside = (c: Vec) => oklabToLinear(c).every((x) => x >= -1e-4 && x <= 1.0001);
const full = (L: number, h: number): Vec => { let c = CHROMA; while (c > 0.02 && !inside(oklch(L, c, h))) c -= 0.004; return oklch(L, c, h); };

interface Family { hue: number; L: number }
const shades = (f: Family, n: number): Vec[] => (n === 1 ? [full(f.L, f.hue)] : [full(f.L - SHADE / 2, f.hue - 6), full(f.L + SHADE / 2, f.hue + 6)]);
const sizes = FAMILIES.map((f) => TOPICS.filter((t) => t.family === f).length);
/** The least room above the floors, and a little for the room elsewhere. */
function score(all: Family[], theme: ThemeName): number {
  const groups = all.map((f, i) => shades(f, sizes[i]));
  if (groups.flat().some((c) => groundContrast(c, theme) < (theme === "light" ? 3.6 : MIN_CONTRAST + 1))) return -1e6;
  let least = Infinity, sum = 0;
  for (const v of VISION_NAMES) {
    const floor = v === "normal" ? FAMILY_FLOOR.normal : FAMILY_FLOOR.dichromat, eyes = groups.map((g) => g.map((c) => seen(c, theme, v))), fixed = FIXED[theme].map((c) => seen(linearToOklab(hexToLinear(c)), theme, v));
    const add = (d: number, f: number) => { least = Math.min(least, d / f); sum += Math.min(3, d / f); };
    eyes.forEach((g, i) => { if (g.length > 1) add(deltaE2000(g[0], g[1]), SHADE_FLOOR); for (const c of g) { for (const x of fixed) add(deltaE2000(c, x), v === "normal" ? 17 : 2); for (const o of eyes.slice(i + 1)) for (const d of o) add(deltaE2000(c, d), floor); } });
  }
  return least * 100 + sum / 100;
}
let seed = 7;
const random = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
const LIGHT: Record<ThemeName, [number, number]> = { light: [0.42, 0.62], dark: [0.68, 0.85] };
function fit(theme: ThemeName, hues?: number[]): { all: Family[]; score: number } {
  const [a, b] = LIGHT[theme];
  const ok = (h: number, i: number) => ARCS.some(([x, y]) => h >= x && h <= y) && Math.abs(h - NEAR[FAMILIES[i]]) <= REACH;
  let best = { all: [] as Family[], score: -Infinity };
  for (let start = 0; start < 14; start++) {
    let now = FAMILIES.map((_, i): Family => ({ hue: hues?.[i] ?? NEAR[FAMILIES[i]], L: a + (b - a) * random() })), at = score(now, theme);
    for (let step = 0, size = 1; step < 900; step++, size = 1 - step / 1000) {
      const i = Math.floor(random() * now.length), next = now.map((f) => ({ ...f }));
      if (!hues) next[i].hue += (random() - 0.5) * 50 * size; else next[i].hue = hues[i] + (random() - 0.5) * 12;
      next[i].L = Math.min(b, Math.max(a, next[i].L + (random() - 0.5) * 0.16 * size));
      if (!ok(next[i].hue, i)) continue;
      const s = score(next, theme);
      if (s > at) { now = next; at = s; }
    }
    if (at > best.score) best = { all: now, score: at };
  }
  return best;
}
const hex = (c: Vec) => `#${oklabToLinear(c).map((x) => { const v = Math.min(1, Math.max(0, x)), s = v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055; return Math.round(s * 255).toString(16).padStart(2, "0"); }).join("")}`;
const light = fit("light"), dark = fit("dark", light.all.map((f) => f.hue));
const list = (all: Family[]) => FAMILIES.flatMap((f, i) => { const c = shades(all[i], sizes[i]); return TOPICS.filter((t) => t.family === f).map((t, k) => `--topic-${t.id}: ${hex(c[k])};`); }).join(" ");
const css = `/* Written by scripts/topic-colours.ts. */
:root { ${list(light.all)} }
:root[data-theme="dark"] { ${list(dark.all)} }
@media (prefers-color-scheme: dark) { :root:not([data-theme="light"]) { ${list(dark.all)} } }
${TOPICS.map((t) => `[data-topic="${t.id}"] { --topic: var(--topic-${t.id}); }`).join("\n")}
`;
console.log(css, light.score.toFixed(1), dark.score.toFixed(1));
if (process.argv[2] === "--check") { if (readFileSync(FILE, "utf8") !== css) { console.error("src/styles/topics.css is not what the script writes"); process.exit(1); } } else writeFileSync(FILE, css);
