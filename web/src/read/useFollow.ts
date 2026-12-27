// The passage on the reading line, three tenths of the way down the window. The pane follows it until the reader holds a passage, and
// the left column follows it whenever the passage in the pane is out of sight.
// Near the end of the paper the line moves down, so that the last passages reach it too.
import { useEffect, useState, type RefObject } from "react";

export const barFoot = (): number => Math.max(0, document.querySelector(".topbar")?.getBoundingClientRect().bottom ?? 0);
export function readingLine(): number {
  const top = barFoot(), high = window.innerHeight - top, left = document.documentElement.scrollHeight - window.innerHeight - window.scrollY, near = high * 0.7;
  return top + high * (left < near && window.scrollY > 0 ? 0.3 + 0.62 * (1 - Math.max(0, left) / near) : 0.3);
}
export function useFollow(root: RefObject<HTMLElement | null>, on: boolean): string | undefined {
  const [at, set] = useState<string>();
  useEffect(() => {
    const el = root.current;
    if (!on || !el) return set(undefined);
    let asked = 0;
    const look = () => {
      asked = 0;
      const line = readingLine();
      let best: string | undefined, far = Infinity;
      for (const x of el.querySelectorAll<HTMLElement>(".blk")) {
        const b = x.getBoundingClientRect(), d = line < b.top ? b.top - line : line > b.bottom ? line - b.bottom : 0;
        if (d < far) { far = d; best = x.id.slice(2); }
        if (b.top > line) break;
      }
      set(best);
    };
    const ask = () => { asked ||= requestAnimationFrame(look); };
    look();
    const sizes = new ResizeObserver(ask);
    sizes.observe(el);
    window.addEventListener("scroll", ask, { passive: true }); window.addEventListener("resize", ask);
    return () => { cancelAnimationFrame(asked); sizes.disconnect(); window.removeEventListener("scroll", ask); window.removeEventListener("resize", ask); };
  }, [root, on]);
  return at;
}
/** Where a passage is when none of it is in the window: above it or below it. */
export function useAway(id: string | undefined): "above" | "below" | undefined {
  const [away, set] = useState<"above" | "below">();
  useEffect(() => {
    const el = id ? document.getElementById(`p-${id}`) : null;
    if (!el) return set(undefined);
    let asked = 0;
    const look = () => { asked = 0; const b = el.getBoundingClientRect(); set(b.bottom < barFoot() + 8 ? "above" : b.top > window.innerHeight - 8 ? "below" : undefined); };
    const ask = () => { asked ||= requestAnimationFrame(look); };
    look();
    window.addEventListener("scroll", ask, { passive: true }); window.addEventListener("resize", ask);
    return () => { cancelAnimationFrame(asked); window.removeEventListener("scroll", ask); window.removeEventListener("resize", ask); };
  }, [id]);
  return away;
}
