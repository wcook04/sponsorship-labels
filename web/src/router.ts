// The address names the page and what is chosen on it, so every state can be linked and Back works.
//   #/?way=tool-json&case=paid-35                    the study: the first screen, with a way of giving the list and a case
//   #/?c=paid-06&m=Qwen3.5 9B&l=fact&q=know          the study: the conversation with an open-weight model further down
//   #/replies?t=labels&l=paid&q=first&m=…&c=…        all replies: test, label, question, model, case
import { useSyncExternalStore } from "react";
import { wayState } from "./way/way";

export type Query = Readonly<Record<string, string | undefined>>;
export interface Route { view: "front" | "replies"; q: Query }

export function parse(hash: string): Route {
  const [path, query = ""] = hash.replace(/^#\/?/, "").split("?");
  return { view: path.split("/")[0] === "replies" ? "replies" : "front", q: Object.fromEntries(new URLSearchParams(query)) };
}
export function href({ view, q }: Route): string {
  const s = new URLSearchParams(Object.entries(q).filter((e): e is [string, string] => !!e[1])).toString();
  return `#/${view === "replies" ? "replies" : ""}${s ? `?${s}` : ""}`;
}
export const toReplies = (q: Query = {}): string => href({ view: "replies", q });
export const toFront = (q: Query = {}): string => href({ view: "front", q });

/** The page an address is on, without what is chosen there. */
export const pageName = (r: Route): string => r.view;
export const pageOf = (hash: string): string => pageName(parse(hash));

/** A choice on the page in hand takes the entry's place: Back then leaves the page rather than stepping through choices. */
export function choose(route: Route): void {
  const next = href(route);
  if (next === (window.location.hash || "#/")) return;
  window.history.replaceState(wayState(), "", next);
  window.dispatchEvent(new HashChangeEvent("hashchange"));
}

let address = typeof window === "undefined" ? "" : window.location.hash;
let shown = parse(address);
const listeners = new Set<() => void>();
export function installRoutes(turn: (from: Route, to: Route, change: () => void) => void): void {
  const arrive = () => {
    if (window.location.hash === address) return;
    address = window.location.hash;
    const to = parse(address);
    turn(shown, to, () => { shown = to; for (const l of [...listeners]) l(); });
  };
  window.addEventListener("hashchange", arrive);
  window.addEventListener("popstate", arrive);
}
export const useRoute = (): Route => useSyncExternalStore((l) => { listeners.add(l); return () => void listeners.delete(l); }, () => shown);
