// The first visit. The counts, the list and the request are there from the start, the bars grow, and the sentence from the
// reasoning and the reply follow within about a second. Once. With prefers-reduced-motion, on a narrow window or at an address with a choice in it, nothing plays.
import { useEffect, useState } from "react";
import { reducedMotion } from "../theme";

const KEY = "sponsorship-seen", TIMES = [450, 1000];
export const DONE = TIMES.length;
const seen = () => { try { return !!localStorage.getItem(KEY); } catch { return true; } };
const see = () => { try { localStorage.setItem(KEY, "1"); } catch { /* storage unavailable: it plays again next time */ } };

/** 0 the counts, the list and the request, 1 the reasoning, DONE the reply. */
export function useBeat(plain: boolean): number {
  const [beat, set] = useState(() => (!plain || seen() || reducedMotion() || window.innerWidth < 900 ? DONE : 0));
  useEffect(() => {
    if (beat === DONE) return see();
    const end = () => set(DONE), timers = TIMES.map((t, i) => window.setTimeout(() => set((b) => Math.max(b, i + 1)), t));
    window.addEventListener("pointerdown", end); window.addEventListener("keydown", end); window.addEventListener("wheel", end, { passive: true });
    return () => { timers.forEach(clearTimeout); window.removeEventListener("pointerdown", end); window.removeEventListener("keydown", end); window.removeEventListener("wheel", end); };
    // The timers are set once, from the first beat.
  }, [beat === DONE]);
  return beat;
}
