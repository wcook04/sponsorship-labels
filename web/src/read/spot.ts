// The reader's place: the passage at the top of the window, and the letter in it that begins the first whole line there. It is found
// again when the lines of the text break elsewhere, because the device was turned or the window became narrower.
export interface Spot { /** The id of a passage or a heading. */ id: string; /** The letter, counted in the text of that element. */ letter: number; /** How far down the window that line stood. */ top: number; /** The width of the window. */ width: number }

const bar = () => document.querySelector(".topbar")?.getBoundingClientRect().height ?? 0;

/** The box of one letter. */
function letterAt(el: Element, letter: number): DOMRect {
  const it = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
  let left = letter;
  for (let t = it.nextNode() as Text | null; t; left -= t.length, t = it.nextNode() as Text | null) if (left < t.length) {
    const r = document.createRange();
    r.setStart(t, left); r.setEnd(t, left + 1);
    return r.getBoundingClientRect();
  }
  return el.getBoundingClientRect();
}

export function spotNow(root: HTMLElement): Spot | undefined {
  const line = bar() + 4;
  // In two columns the figures are beside the text.
  const el = [...root.querySelectorAll<HTMLElement>("h1, .psg, .sec > :is(h2, h3), .fig")].find((x) => !x.closest(".rd-fig") && x.getBoundingClientRect().bottom > line + 8);
  if (!el || window.scrollY < 8) return;
  const box = el.getBoundingClientRect();
  if (box.top >= line || el.matches(".fig")) return { id: el.id, letter: 0, top: box.top, width: window.innerWidth };
  let low = 0, high = el.textContent!.length - 1;
  while (low < high) { const mid = (low + high) >> 1; if (letterAt(el, mid).top >= line) high = mid; else low = mid + 1; }
  return { id: el.id, letter: low, top: letterAt(el, low).top, width: window.innerWidth };
}

export function goToSpot(spot: Spot | undefined): void {
  const el = spot && document.getElementById(spot.id);
  if (el) window.scrollBy({ top: (spot.letter ? letterAt(el, spot.letter) : el.getBoundingClientRect()).top - Math.max(spot.top, el.matches(".fig") ? -Infinity : bar() + 4), behavior: "instant" });
}

/** Keeps the place while `root` is on the page. `turned` is called after each return to it. */
export function keepSpot(root: HTMLElement, turned: () => void): { stop(): void } {
  let spot = spotNow(root), width = window.innerWidth, until = 0, asked = 0, timers: number[] = [];
  const save = () => { asked = 0; if (window.innerWidth === width && performance.now() > until) spot = spotNow(root); };
  const scroll = () => { if (window.innerWidth === width) asked ||= window.setTimeout(save, 60); };
  const back = () => { if (spot) goToSpot(spot); else window.scrollTo({ top: 0, behavior: "instant" }); turned(); };
  // The columns change, then the figures and notes take their new sizes, so the place is looked for again a few times.
  const resize = () => {
    if (window.innerWidth === width) return;
    width = window.innerWidth; until = performance.now() + 500;
    timers.forEach(clearTimeout); clearTimeout(asked); asked = 0;
    timers = [0, 40, 140, 350].map((ms) => window.setTimeout(back, ms));
    requestAnimationFrame(back);
  };
  window.addEventListener("scroll", scroll, { passive: true }); window.addEventListener("resize", resize);
  return { stop: () => { window.removeEventListener("scroll", scroll); window.removeEventListener("resize", resize); timers.forEach(clearTimeout); clearTimeout(asked); } };
}
