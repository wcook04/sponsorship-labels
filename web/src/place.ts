// The address says where the reader is and what is open:  #/2.3?r=paid&case=paid-43
// `r` is a set of replies (evidence/sets.ts) and `case` the request shown. Opening the replies adds an entry to the browser's
// history, so Back closes them. Choosing another request changes that entry. Addresses of earlier versions of the site are read by
// evidence/old.ts, which gives the same replies here.
import { useSyncExternalStore } from "react";
import { fromOld } from "./evidence/old";
import type { Place } from "./types";

const CHANGED = "place";
export function read(hash: string): Place {
  const [path, query = ""] = hash.replace(/^#\/?/, "").split("?"), q = new URLSearchParams(query);
  const old = fromOld(path, q);
  if (old) return old;
  return { at: path || undefined, r: q.get("r") ?? undefined, id: q.get("case") ?? undefined };
}
export function address({ at, r, id }: Place): string {
  const q = new URLSearchParams();
  if (r) q.set("r", r);
  if (r && id) q.set("case", id);
  return `#/${at ?? ""}${q.size ? `?${q}` : ""}`;
}

let hash = "", now: Place = {};
const current = (): Place => { if (window.location.hash !== hash) { hash = window.location.hash; now = read(hash); } return now; };
const tell = () => window.dispatchEvent(new Event(CHANGED));
const listen = (f: () => void) => { for (const e of [CHANGED, "popstate", "hashchange"]) window.addEventListener(e, f); return () => { for (const e of [CHANGED, "popstate", "hashchange"]) window.removeEventListener(e, f); }; };
export const usePlace = (): Place => useSyncExternalStore(listen, current);

/** The passage that holds what is being pressed, such as a square of a figure or of a note. */
const pressedIn = () => { const el = window.event?.target instanceof Element ? window.event.target.closest<HTMLElement>("[id^='p-'], [data-at]") : null; return el?.dataset.at ?? el?.id.slice(2); };

/** Opens a set of replies, at one case where one is given. The page does not move. `at` is the passage of the count that was pressed. */
export function openReplies(r: string, id?: string, at?: string): void {
  const was = current(), next = address({ at: at ?? pressedIn() ?? was.at, r, id });
  if (was.r) window.history.replaceState(window.history.state, "", next);
  else window.history.pushState({ opened: true }, "", next);
  tell();
}
export function closeReplies(): void {
  const was = current();
  if (!was.r) return;
  if ((window.history.state as { opened?: boolean } | null)?.opened) return window.history.back();
  window.history.replaceState(null, "", address({ at: was.at }));
  tell();
}
/** Goes to a passage by a link inside the page. The entry that is left keeps its scroll position and the line that was at the top
    (`spot`, read/spot.ts), and the new one the name of the place left. */
export function goTo(at: string, from: string, spot?: unknown): void {
  window.history.replaceState({ ...window.history.state, y: window.scrollY, spot }, "");
  window.history.pushState({ from }, "", address({ at }));
  tell();
}
