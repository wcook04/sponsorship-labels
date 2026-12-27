// The Sources tab: what the points and answers of the Context tab cite, then the works that the paper cites in the passage.
import { PANE } from "../copy";
import type { Passage } from "../types";
import { citedIn, CONTEXT, sourcesOf, WORKS } from "./context";

const Out = () => <svg className="src__out" viewBox="0 0 10 10" aria-hidden="true"><path d="M2 8 8 2M3.4 2H8v4.6" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" /></svg>;
interface One { id: string; no?: string; title: string; who: string; where?: string; to: string; fors: string[] }

export function Sources({ passage, lit }: { passage: Passage; lit?: string }) {
  const own = sourcesOf(CONTEXT[passage.id]).map(({ source: s, fors }, i): One => ({ id: String(i + 1), no: String(i + 1), title: s.title, who: s.who, where: s.where, to: s.to, fors }));
  const cited = citedIn(passage).flatMap((id): One[] => (WORKS[id] ? [{ id, no: `[${id.slice(4)}]`, title: WORKS[id].title, who: WORKS[id].who, where: WORKS[id].where, to: WORKS[id].to, fors: [WORKS[id].for] }] : []));
  const group = (name: string, all: One[]) => all.length > 0 && (
    <section>
      <h3 className="view__label">{name}</h3>
      <ol className="src">
        {all.map((s) => (
          <li key={s.id} data-src={s.id} data-lit={s.id === lit || undefined}>
            <span className="src__n">{s.no}</span>
            <div>
              <p className="src__title"><a href={s.to} target="_blank" rel="noopener">{s.title}<Out /></a></p>
              <p className="src__who">{[s.who, s.where].filter(Boolean).join(", ")}</p>
              {s.fors.map((x) => <p key={x} className="src__for">{x}</p>)}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
  return <div className="view sources">{group(PANE.cited(passage.kind), cited)}{group(PANE.behind, own)}</div>;
}
export const hasSources = (p: Passage): boolean => citedIn(p).some((id) => WORKS[id]) || sourcesOf(CONTEXT[p.id]).length > 0;
