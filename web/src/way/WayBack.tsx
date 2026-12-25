// The button in the top bar that goes back to where the last link was pressed (way.ts). The first page has none.
import { SHELL } from "../copy";
import { pageName, type Route } from "../router";
import "./way.css";
import { goBack, useWay } from "./way";

export function WayBack({ route }: { route: Route }) {
  const way = useWay();
  if (!way || route.view === "front" || way.page === pageName(route)) return null;
  const words = way.label ? `${SHELL.back} ${SHELL.to(way.label)}` : SHELL.back;
  return (
    <button type="button" className="wayback" title={words} aria-label={words} onClick={() => goBack(way)}>
      <svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true">
        <path d="M7.5 2.5L4 6l3.5 3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <span>{SHELL.back}</span>
      {way.label && <span className="wayback__to">{SHELL.to(way.label)}</span>}
    </button>
  );
}
