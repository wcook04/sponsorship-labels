// The address says which passage is held and what the pane shows of it:  #/2.3?r=paid&case=paid-43
// `r` is a set of replies (evidence/sets.ts) and `case` the request shown; `t` is a tab without either. Without a passage the pane
// follows the text. Holding a passage changes the entry in the browser's history. A link inside the page adds one, and so does the
// sheet of a narrow window, so that Back closes it. Addresses of earlier versions of the site are read by evidence/old.ts.
import { useSyncExternalStore } from "react";
import { fromOld } from "./evidence/old";
import type { Place, Tab } from "./types";

export const ONE_COLUMN = "print, (max-width: 56em)";
const CHANGED = "place";
export function read(hash: string): Place {
  const [path, query = ""] = hash.replace(/^#\/?/, "").split("?"), q = new URLSearchParams(query);
  const old = !path && q.has("t") ? undefined : fromOld(path, q);
  if (old) return old;
  const t = q.get("t");
  return { at: path || undefined, r: q.get("r") ?? undefined, id: q.get("case") ?? undefined, s: q.get("s") ?? undefined, t: t === "replies" || t === "sources" ? t : undefined };
}
export function address({ at, t, r, id, s }: Place): string {
  const q = new URLSearchParams();
  if (r) { q.set("r", r); if (id) q.set("case", id); }
  else if (t) { q.set("t", t); if (t === "sources" && s) q.set("s", s); }
  return `#/${at ?? ""}${q.size ? `?${q}` : ""}`;
}
/** The tab that an address asks for. */
export const tabOf = ({ r, t }: Place): Tab => (r ? "replies" : (t ?? "context"));

let hash = "", now: Place = {};
export const current = (): Place => { if (window.location.hash !== hash) { hash = window.location.hash; now = read(hash); } return now; };
const tell = (what = CHANGED) => window.dispatchEvent(new Event(what));
const listen = (f: () => void) => { for (const e of [CHANGED, "popstate", "hashchange"]) window.addEventListener(e, f); return () => { for (const e of [CHANGED, "popstate", "hashchange"]) window.removeEventListener(e, f); }; };
export const usePlace = (): Place => useSyncExternalStore(listen, current);

export interface Left { /** This entry opened the sheet. */ sheet?: boolean; /** The name of the place that a link was in. */ from?: string; y?: number; spot?: unknown }
export const left = (): Left => (window.history.state ?? {}) as Left;

/** What the pane shows changes, and the page stays where it is. */
function set(next: Place): void {
  const opens = next.at && !current().at && window.matchMedia(ONE_COLUMN).matches;
  if (opens) window.history.pushState({ sheet: true }, "", address(next));
  else window.history.replaceState(window.history.state, "", address(next));
  tell();
}
/** The tab that the reader chose last. The address of a phone loses it when the sheet closes. */
let chosen: Tab = "context";
/** Holds a passage. The tab stays as it is. */
export const hold = (at: string): void => { const was = current(), t = !was.at && window.matchMedia(ONE_COLUMN).matches ? chosen : tabOf(was); set({ at, t: t === "context" ? undefined : t }); };
/** Lets go of it: the pane follows the text again, or the sheet closes. */
export function release(): void {
  const was = current();
  if (!was.at) return;
  if (left().sheet) return window.history.back();
  const t = tabOf(was);
  // On a phone the way back stays when the sheet closes.
  window.history.replaceState(window.matchMedia(ONE_COLUMN).matches ? left() : { ...left(), from: undefined }, "", address({ t: t === "context" ? undefined : t }));
  tell();
}
export const show = (t: Tab): void => { chosen = t; const { at } = current(); set({ at, t: t === "context" ? undefined : t }); };

/** The passage that holds what is being pressed, such as a square of a figure. The pane carries the passage that it is about. */
const pressedIn = () => { const el = window.event?.target instanceof Element ? window.event.target.closest<HTMLElement>("[id^='p-'], [data-at]") : null; return el?.dataset.at ?? el?.id.slice(2); };
/** Shows a set of replies, at one case where one is given, and holds the passage. */
export const openReplies = (r: string, id?: string, at?: string): void => { chosen = "replies"; set({ at: at ?? pressedIn() ?? current().at, r, id }); };
/** Shows the sources of a passage, and points at one of them. */
export const openSource = (s: string, at?: string): void => { chosen = "sources"; set({ at: at ?? pressedIn() ?? current().at, t: "sources", s }); };

/** Goes to a passage by a link inside the page. The entry that is left keeps its scroll position and the line that was at the top
    (`spot`, read/spot.ts), and the new one the name of the place left. */
export function goTo(at: string, from: string, spot?: unknown): void {
  const t = current().r ? undefined : current().t;
  window.history.replaceState({ ...window.history.state, y: window.scrollY, spot }, "");
  window.history.pushState({ from }, "", address({ at, t }));
  tell(); tell("go");
}
