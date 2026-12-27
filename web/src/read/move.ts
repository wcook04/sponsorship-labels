// Where the page scrolls, and when. Holding a passage never moves it. A link inside the page does, and Back returns to the place that
// was left. The page keeps its own scroll positions, because the browser would also restore one when the sheet of a phone closes.
import { useEffect, useLayoutEffect, type RefObject } from "react";
import { passageOf } from "../evidence/old";
import { left, ONE_COLUMN, read, type Left } from "../place";
import { goToSpot, spotNow, type Spot } from "./spot";

/** "5.1" is the first passage of Section 5, and "s5.1" the heading of Section 5.1. */
const target = (root: HTMLElement | null, at: string) => root?.querySelector<HTMLElement>(at.startsWith("s") ? `#${CSS.escape(`h-${at.slice(1)}`)}` : `#${CSS.escape(`p-${at}`)}, #${CSS.escape(`h-${at}`)}`);
/** The first passage of a section begins at the heading. */
export const beginning = (el: HTMLElement): number => { const h = el.previousElementSibling; return (h?.matches("h2, h3") ? h : el).getBoundingClientRect().top; };
const bar = () => document.querySelector(".topbar")?.getBoundingClientRect().height ?? 0;

/** Scrolls to a passage or a heading. What is whole in the window stays where it is, unless the page has only just opened. */
function arrive(root: HTMLElement | null, at: string, first = false): void {
  const el = target(root, at);
  if (!el) return;
  // On a phone the sheet covers the lower part of the window, and more of it with replies.
  const set = read(window.location.hash).r, one = window.matchMedia(ONE_COLUMN).matches, sheet = one && el.matches(".blk") ? Math.max(document.querySelector<HTMLElement>(".pane")?.offsetHeight ?? 0, window.innerHeight * (set ? 0.66 : 0.3)) : 0, low = window.innerHeight - sheet;
  // The abstract is under the title, and has the top of the page where some of it shows.
  if (at === "abstract") { window.scrollTo({ top: 0, behavior: "instant" }); if (el.getBoundingClientRect().top < low - 60) return; }
  const box = el.getBoundingClientRect(), whole = box.top >= bar() + 8 && box.bottom <= low - 8;
  if (first || !whole) window.scrollTo({ top: Math.max(0, window.scrollY + beginning(el) - bar() - 24), behavior: "instant" });
  // The count whose replies are asked for is in sight too.
  const count = sheet && set ? el.querySelector(`.count[data-set="${CSS.escape(set)}"]`)?.getBoundingClientRect() : undefined;
  if (count && count.bottom > low - 16) window.scrollBy({ top: count.top - (bar() + low) / 2, behavior: "instant" });
  el.focus({ preventScroll: true });
}

/** The place that was left: the same scroll position, or the same line where the window has another width now. */
const back = ({ y, spot }: Left) => (spot && (spot as Spot).width !== window.innerWidth ? goToSpot(spot as Spot) : window.scrollTo({ top: y, behavior: "instant" }));

export function useMoves(root: RefObject<HTMLElement | null>): void {
  // The first place: the passage of the address, or where the reader was before a reload.
  useLayoutEffect(() => {
    window.history.scrollRestoration = "manual";
    const here = read(window.location.hash), was = left(), at = here.at ?? (here.r && passageOf(here.r));
    const go = () => { if (was.y !== undefined) back(was); else if (at) arrive(root.current, at, true); };
    go();
    // The typefaces and the figures change the heights as they arrive, so the place is found again each time the page grows or shrinks,
    // until the reader scrolls, presses or types, or the window or the address changes. A page that is shorter for a moment scrolls
    // by itself, so a changed scroll position alone does not end this.
    const settle = new ResizeObserver(go);
    const ends = ["wheel", "touchstart", "pointerdown", "keydown", "resize", "place", "popstate"];
    const stop = () => { settle.disconnect(); clearTimeout(late); for (const e of ends) window.removeEventListener(e, stop, true); }, late = window.setTimeout(() => stop(), 15000);
    for (const e of ends) window.addEventListener(e, stop, { capture: true, passive: true });
    settle.observe(root.current!);
    const leave = () => window.history.replaceState({ ...window.history.state, y: window.scrollY, spot: root.current && spotNow(root.current) }, "");
    // A browser can load the page again without keeping what is written as it closes, so the place is kept at each rest.
    let rest = 0;
    const scroll = () => { clearTimeout(rest); rest = window.setTimeout(leave, 250); };
    window.addEventListener("pagehide", leave); window.addEventListener("scroll", scroll, { passive: true });
    return () => { stop(); clearTimeout(rest); window.removeEventListener("pagehide", leave); window.removeEventListener("scroll", scroll); };
  }, []);
  useEffect(() => {
    // The sheet of a phone closes, and opens again, without a move.
    let sheet = left().sheet;
    const go = () => { const { at } = read(window.location.hash); if (at) arrive(root.current, at); };
    const place = () => { sheet = left().sheet; };
    const pop = () => {
      const was = sheet, now = left(), { at } = read(window.location.hash);
      sheet = now.sheet;
      // Closing the sheet moves the page back by itself (Read.tsx). An entry that had a sheet and was left by a link has its own place.
      if (was && !now.sheet) return;
      if (now.y !== undefined) back(now); else if (at) arrive(root.current, at); else window.scrollTo({ top: 0, behavior: "instant" });
    };
    window.addEventListener("go", go); window.addEventListener("place", place); window.addEventListener("popstate", pop);
    return () => { window.removeEventListener("go", go); window.removeEventListener("place", place); window.removeEventListener("popstate", pop); };
  }, []);
}
