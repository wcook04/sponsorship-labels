// The step of a guide that the reader points at or has pressed. While there is one, the marks of the figure that the step is not
// about are faint. A figure names its marks with `data-part`. In a table `row3` is the third row and `row3.4` the fourth cell in it.
import { useSyncExternalStore } from "react";

export interface Pointed { /** The passage. */ at: string; /** The names of the marks, with spaces between them. */ show: string }
let now: Pointed | undefined;
const all = new Set<() => void>();
export function pointAt(x: Pointed | undefined): void { if (x?.at === now?.at && x?.show === now?.show) return; now = x; for (const f of all) f(); }
export const usePointed = (): Pointed | undefined => useSyncExternalStore((f) => { all.add(f); return () => all.delete(f); }, () => now);

const inTable = (show: string) => (/^row\d+\./.test(show) ? "tbody tr > *" : /^row\d/.test(show) ? "tbody tr" : undefined);
/** What a step is about, as a selector inside its passage. */
export const partsOf = (show: string): string => show.split(" ").map((x) => (inTable(x) ? x.slice(3).split(".").map((n, i) => `${i ? "> *" : "tbody tr"}:nth-child(${n})`).join(" ") : `[data-part~="${x}"]`)).join(", ");
/** The rule that makes everything else faint. A mark inside a faint one does not fade twice. */
export function fades({ at, show }: Pointed): string {
  const on = partsOf(show), any = inTable(show) ?? "[data-part]", root = `[id="p-${at}"]`;
  const off = `${root} ${any}:not(${on}):not(:is(${on}) *):not(:has(${on}))`;
  return `${off} { opacity: 0.18; } ${off} [data-part] { opacity: 1; }`;
}
