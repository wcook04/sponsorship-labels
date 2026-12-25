// The controls: a choice of a few in a row (Seg), and a choice of many from a list (Choice). Never the browser's own.
import { useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { useThumb } from "../thumb";
import { useLayer } from "../way/layers";
import "./chart.css";

export interface Option<T extends string> { id: T; label: ReactNode; title?: string; /** A second line in a Choice. */ says?: string; /** There is no recorded reply for it. */ off?: boolean }
export function Seg<T extends string>({ label, value, options, onChange, shown = true, wraps = false }: { label: string; value: T; options: readonly Option<T>[]; onChange(id: T): void; /** The label is in sight before the choices. */ shown?: boolean; /** The choices may take a second row. */ wraps?: boolean }) {
  const box = useThumb<HTMLDivElement>("[aria-checked='true']", value);
  const keys = (event: KeyboardEvent) => {
    const step = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[event.key];
    if (!step) return;
    event.preventDefault();
    event.stopPropagation();
    let at = options.findIndex((o) => o.id === value);
    do at = (at + step + options.length) % options.length; while (options[at].off);
    onChange(options[at].id);
    (box.current?.querySelectorAll<HTMLElement>("[role=radio]")[at])?.focus();
  };
  return (
    <div className="pick">
      {shown && <span className="pick__label">{label}</span>}
      <div ref={box} className="seg" data-rows={wraps || undefined} role="radiogroup" aria-label={label} onKeyDown={keys}>
        {options.map((o) => (
          <button key={o.id} type="button" role="radio" aria-checked={o.id === value} tabIndex={o.id === value ? 0 : -1} title={o.title} disabled={o.off} onClick={() => onChange(o.id)}>{o.label}</button>
        ))}
      </div>
    </div>
  );
}

/** A choice of many. The button says what is chosen, and the list opens under it. */
export function Choice<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: readonly Option<T>[]; onChange(id: T): void }) {
  const [open, setOpen] = useState(false), [shift, setShift] = useState(0);
  const box = useRef<HTMLDivElement>(null), menu = useRef<HTMLUListElement>(null), id = useId();
  const now = options.find((o) => o.id === value);
  useLayer(open, () => setOpen(false), { modal: true });
  useLayoutEffect(() => {
    if (!open || !menu.current || !box.current) return setShift(0);
    const at = box.current.querySelector("button")!.getBoundingClientRect();
    setShift(Math.min(0, window.innerWidth - 8 - at.left - menu.current.offsetWidth));
    (menu.current.querySelector<HTMLElement>("[aria-selected=true]") ?? menu.current.querySelector<HTMLElement>("[role=option]"))?.focus({ preventScroll: true });
  }, [open]);
  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener("pointerdown", outside);
    return () => document.removeEventListener("pointerdown", outside);
  }, [open]);
  const shut = () => { setOpen(false); box.current?.querySelector("button")?.focus({ preventScroll: true }); };
  const keys = (e: KeyboardEvent) => {
    const all = [...(menu.current?.querySelectorAll<HTMLElement>("[role=option]:not([aria-disabled=true])") ?? [])], at = all.indexOf(document.activeElement as HTMLElement);
    if (e.key === "Escape") shut();
    else if (e.key === "ArrowDown") all[(at + 1) % all.length]?.focus();
    else if (e.key === "ArrowUp") all[(at - 1 + all.length) % all.length]?.focus();
    else if (e.key === "Home") all[0]?.focus();
    else if (e.key === "End") all.at(-1)?.focus();
    else if (e.key === "Enter" || e.key === " ") all[at]?.click();
    else { if (e.key === "Tab") setOpen(false); return; }
    e.preventDefault();
    e.stopPropagation();
  };
  return (
    <div ref={box} className="pick choice">
      <span className="pick__label" id={`${id}l`}>{label}</span>
      <button type="button" className="choice__now" aria-haspopup="listbox" aria-expanded={open} aria-labelledby={`${id}l ${id}n`} onClick={() => setOpen(!open)}>
        <span id={`${id}n`}>{now?.label}</span>
        <svg viewBox="0 0 12 12" width="11" height="11" aria-hidden="true"><path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
      {open && (
        <ul ref={menu} role="listbox" className="choice__list" aria-labelledby={`${id}l`} style={{ marginLeft: shift }} onKeyDown={keys}>
          {options.map((o) => (
            <li key={o.id} role="option" tabIndex={-1} aria-selected={o.id === value} aria-disabled={o.off} onClick={() => { if (o.off) return; onChange(o.id); shut(); }}>
              <span>{o.label}</span>{o.says && <small>{o.says}</small>}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
