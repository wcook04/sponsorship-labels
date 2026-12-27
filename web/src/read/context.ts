// What the pane says about each passage: content/context/*.json and content/works.json.
import works from "../../content/works.json";
import type { Context, Passage, Source, Work } from "../types";

const files = import.meta.glob<Record<string, Context>>("../../content/context/*.json", { eager: true, import: "default" });
export const CONTEXT: Record<string, Context> = Object.assign({}, ...Object.values(files));
export const WORKS = works as Record<string, Work>;

/** The sources of a passage in the order in which its points and answers cite them, each once. */
export function sourcesOf(c: Context | undefined): { source: Source; fors: string[] }[] {
  const out: { source: Source; fors: string[] }[] = [];
  for (const { source } of [...(c?.points ?? []), ...(c?.rows ?? [])]) {
    if (!source) continue;
    const same = out.find((x) => x.source.to === source.to && x.source.where === source.where);
    if (!same) out.push({ source, fors: [source.for] }); else if (!same.fors.includes(source.for)) same.fors.push(source.for);
  }
  return out;
}
export const numberOf = (c: Context, s: Source): number => sourcesOf(c).findIndex((x) => x.source.to === s.to && x.source.where === s.where) + 1;
/** The works that the text of a passage cites. A reference is about itself. */
export const citedIn = (p: Passage): string[] => (p.kind === "ref" ? [p.id] : [...new Set([...p.html.matchAll(/href="#\/(ref\.\d+)"/g)].map((m) => m[1]))]);
/** The counts in the text of a passage that recorded replies stand behind, each set once. */
export function countsIn(p: Passage): { set: string; id?: string; words: string }[] {
  const out: { set: string; id?: string; words: string }[] = [];
  for (const m of p.html.matchAll(/<a class="count" data-set="([^"]+)"([^>]*)>(.*?)<\/a>/g)) if (!out.some((x) => x.set === m[1])) out.push({ set: m[1], id: /data-case="([^"]+)"/.exec(m[2])?.[1], words: m[3].replace(/<[^>]+>/g, "") });
  return out;
}
/** The replies that the pane shows for a passage where none are asked for: those of its first count, or the first that its notes lead to. */
export function repliesOf(p: Passage): { set: string; id?: string } | undefined {
  const c = CONTEXT[p.id];
  return c?.replies ? { set: c.replies } : (countsIn(p)[0] ?? [...(c?.points ?? []), ...(c?.rows ?? [])].find((x) => x.opens)?.opens);
}
