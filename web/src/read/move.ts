// Where the page scrolls, and when. Opening and closing the replies never moves it. A link inside the page does, and Back returns to
// the place that was left. The page keeps its own scroll positions, because the browser would also restore one when the replies close.
import { useEffect, useLayoutEffect, type RefObject } from "react";
import { read } from "../place";
import type { Place } from "../types";

export const ONE_COLUMN = "print, (max-width: 61.99em)";

const base = (set: string) => set.split(".")[0];
/** The count in the text that opens these replies: in the passage of the address where it has one, and otherwise the first. */
export function countAt(root: HTMLElement | null, { at, r, id }: Place): HTMLElement | undefined {
  if (!root || !r) return;
  const all = [...root.querySelectorAll<HTMLElement>(".count")], here = at ? root.querySelector(`#${CSS.escape(`p-${at}`)}`) : null;
  const best = (list: HTMLElement[]) => list.find((x) => x.dataset.set === r && (!id || x.dataset.case === id)) ?? list.find((x) => x.dataset.set === r) ?? list.find((x) => base(x.dataset.set!) === base(r));
  return best(all.filter((x) => here?.contains(x))) ?? (at ? undefined : best(all.filter((x) => !x.closest(".rd-how"))));
}
/** "5.1" is the first passage of Section 5, and "s5.1" the heading of Section 5.1. */
const target = (root: HTMLElement | null, at: string) => root?.querySelector<HTMLElement>(at.startsWith("s") ? `#${CSS.escape(`h-${at.slice(1)}`)}` : `#${CSS.escape(`p-${at}`)}, #${CSS.escape(`h-${at}`)}`);
const bar = () => document.querySelector(".topbar")?.getBoundingClientRect().height ?? 0;

/** Scrolls to a passage or a heading, and shows a line beside it for a moment. What is whole in the window stays where it is. */
export function show(root: HTMLElement | null, at: string): void {
  const el = target(root, at);
  if (at === "abstract") return window.scrollTo({ top: 0, behavior: "instant" });
  if (!el) return;
  const box = el.getBoundingClientRect(), whole = box.top >= bar() + 8 && box.bottom <= window.innerHeight - 8;
  if (!whole) window.scrollTo({ top: Math.max(0, window.scrollY + box.top - bar() - 24), behavior: "instant" });
  el.focus({ preventScroll: true });
  for (const old of root!.querySelectorAll("[data-here]")) old.removeAttribute("data-here");
  void el.offsetWidth; el.setAttribute("data-here", "");
  window.setTimeout(() => el.removeAttribute("data-here"), 1900);
}

interface Left { opened?: boolean; from?: string; y?: number }
const state = () => (window.history.state ?? {}) as Left;

export function useMoves(root: RefObject<HTMLElement | null>, one: boolean): void {
  // The first place: a passage, a count with its replies open, or where the reader was before a reload.
  useLayoutEffect(() => {
    window.history.scrollRestoration = "manual";
    const here = read(window.location.hash), { y } = state();
    const go = () => {
      const count = here.r ? countAt(root.current, here) : undefined;
      if (y !== undefined) window.scrollTo({ top: y, behavior: "instant" });
      else if (count) window.scrollTo({ top: Math.max(0, window.scrollY + count.getBoundingClientRect().top - window.innerHeight * (one ? 0.16 : 0.3)), behavior: "instant" });
      else if (here.at) show(root.current, here.at);
    };
    go();
    // The typefaces and the figures change the heights once. A reader who has scrolled by then stays there.
    const was = window.scrollY;
    void document.fonts.ready.then(() => { if (window.scrollY === was) go(); });
    const leave = () => window.history.replaceState({ ...window.history.state, y: window.scrollY }, "");
    window.addEventListener("pagehide", leave);
    return () => window.removeEventListener("pagehide", leave);
  }, []);
  useEffect(() => {
    let was = read(window.location.hash);
    const move = (e: Event) => {
      const now = read(window.location.hash), before = was, left = state();
      was = now;
      if (e.type === "place") { if (!now.r && !before.r && now.at) show(root.current, now.at); return; }
      if (before.r || (now.r && left.opened)) return;
      if (left.y !== undefined) window.scrollTo({ top: left.y, behavior: "instant" });
      else if (now.r) { const c = countAt(root.current, now); if (c) window.scrollTo({ top: window.scrollY + c.getBoundingClientRect().top - window.innerHeight * (one ? 0.16 : 0.3), behavior: "instant" }); }
      else if (now.at) show(root.current, now.at);
      else window.scrollTo({ top: 0, behavior: "instant" });
    };
    window.addEventListener("place", move); window.addEventListener("popstate", move);
    return () => { window.removeEventListener("place", move); window.removeEventListener("popstate", move); };
  }, [one]);
}
