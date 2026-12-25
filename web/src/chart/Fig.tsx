// The frame of every figure: its title, which says what the figure shows, one line on what is drawn, its controls, and
// a "?" that opens a plain explanation under the drawing.
import { useId, useState, type ReactNode } from "react";
import { FIGURE } from "../copy";
import { useLayer } from "../way/layers";
import "./chart.css";

export interface Explanation {
  /** What was measured, in everyday words. */
  shows: ReactNode;
  /** What one mark is, and what higher, further right or darker means. */
  read: ReactNode;
  /** One mark on this figure read out with its own numbers, worked out from the data that is drawn. */
  example?: ReactNode;
  /** The mistake a newcomer is likely to make. */
  care?: ReactNode;
  /** Further counts, one row each. */
  table?: { title: string; says: string; head: string[]; rows: string[][] };
}
const PARTS = ["shows", "read", "example", "care"] as const;

export function Fig({ title, sub, explain, controls, children, className = "", level = 2 }: { title: ReactNode; sub?: ReactNode; explain: Explanation; controls?: ReactNode; children: ReactNode; className?: string; level?: 2 | 3 }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  useLayer(open, () => setOpen(false));
  const Title = `h${level}` as const;
  return (
    <section className={`fig ${className}`}>
      <header className="fig__top">
        <div className="fig__head">
          <Title className="fig__title">
            {title}{"\u00a0"}<button type="button" className="fig__ask" aria-expanded={open} aria-controls={id} aria-label={FIGURE.ask} title={FIGURE.ask} onClick={() => setOpen(!open)}>?</button>
          </Title>
          {sub && <p className="fig__sub">{sub}</p>}
        </div>
        {controls && <div className="fig__controls">{controls}</div>}
      </header>
      <div className="fig__body">{children}</div>
      <div id={id} className="fig__plain" data-table={!!explain.table || undefined} hidden={!open}>
        {open && PARTS.map((key) => explain[key] && <p key={key}><b>{FIGURE[key]}</b>{explain[key]}</p>)}
        {open && explain.table && (
          <table>
            <caption><b>{explain.table.title}</b>{explain.table.says}</caption>
            <thead><tr>{explain.table.head.map((x) => <th key={x} scope="col">{x}</th>)}</tr></thead>
            <tbody>{explain.table.rows.map(([name, ...xs]) => <tr key={name}><th scope="row">{name}</th>{xs.map((x, i) => <td key={i}>{x}</td>)}</tr>)}</tbody>
          </table>
        )}
      </div>
    </section>
  );
}
