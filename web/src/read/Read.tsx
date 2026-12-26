// The paper on the left, and its figures and notes on the right, each level with the words that it belongs to.
// In a narrow window there is one column: the figures stand where the paper has them, and the marked words open their note.
import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type MouseEvent, type KeyboardEvent, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { READ } from "../copy";
import { goTo, openReplies, read, usePlace } from "../place";
import type { Note, Paper, Passage, Section } from "../types";
import { marked } from "./mark";
import { Figure, Html, NoteBody } from "./Notes";
import { figureAt, NOTES } from "./paper";
import { Open } from "./Open";
import { useColumn } from "./useColumn";
import { countAt, ONE_COLUMN, useMoves } from "./move";

function useOneColumn(): boolean {
  const [on, set] = useState(() => window.matchMedia(ONE_COLUMN).matches);
  useEffect(() => {
    const media = window.matchMedia(ONE_COLUMN), change = () => set(media.matches), print = () => flushSync(() => set(true));
    media.addEventListener("change", change); window.addEventListener("beforeprint", print); window.addEventListener("afterprint", change);
    return () => { media.removeEventListener("change", change); window.removeEventListener("beforeprint", print); window.removeEventListener("afterprint", change); };
  }, []);
  return on;
}

export function Read({ paper, where }: { paper: Paper; where(s: Section): string }) {
  const place = usePlace(), one = useOneColumn(), root = useRef<HTMLDivElement>(null);
  const [opened, setOpened] = useState<ReadonlySet<string>>(new Set());
  /** The count that opened the replies. */
  const pressed = useRef<HTMLElement | null>(null);
  const figures = useMemo(() => figureAt(paper), [paper]);
  const notesAt = useMemo(() => { const m = new Map<string, Note[]>(); for (const n of NOTES) m.set(n.at, [...(m.get(n.at) ?? []), n]); return m; }, []);
  const at = (id: string) => notesAt.get(id) ?? [];

  const light = useCallback((id: string | undefined) => {
    for (const el of root.current?.querySelectorAll<HTMLElement>("[data-note]") ?? []) el.toggleAttribute("data-lit", el.dataset.note === id);
  }, []);
  useLayoutEffect(() => {
    if (one) for (const el of root.current?.querySelectorAll<HTMLElement>(".rd-words") ?? []) {
      const on = opened.has(el.dataset.note!);
      el.toggleAttribute("data-shown", on);
      if (el.hasAttribute("role")) el.setAttribute("aria-expanded", String(on));
    }
  }, [opened, one]);

  useColumn(root, !one);
  useMoves(root, one);
  // The count that opened the replies stays lit while they are open. A square pressed in a figure lights the figure alone, and an
  // address lights the count that it belongs to.
  useLayoutEffect(() => {
    if (!place.r) { pressed.current = null; return; }
    const el = pressed.current?.isConnected && pressed.current.dataset.set === place.r ? pressed.current : (window.history.state as { opened?: boolean } | null)?.opened ? undefined : countAt(root.current, place);
    pressed.current = el ?? null;
    if (!el) return;
    el.setAttribute("data-open", ""); el.setAttribute("aria-expanded", "true");
    return () => { el.removeAttribute("data-open"); el.removeAttribute("aria-expanded"); };
  }, [place.r, place.at, one]);

  const toggle = (id: string) => setOpened((was) => { const next = new Set(was); if (!next.delete(id)) next.add(id); return next; });
  const click = (e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    const target = e.target as HTMLElement, link = target.closest<HTMLAnchorElement>("a");
    if (link?.dataset.set) {
      e.preventDefault();
      if (link.hasAttribute("data-open")) return window.history.back();
      pressed.current = link;
      return openReplies(link.dataset.set, link.dataset.case, link.closest<HTMLElement>("[id^='p-']")?.id.slice(2) ?? read(link.hash).at);
    }
    if (link?.hash.startsWith("#/") && link.pathname === window.location.pathname) {
      e.preventDefault();
      const to = read(link.hash).at, s = sectionOf(link, paper);
      if (to) goTo(to, s ? where(s) : "");
      return;
    }
    if (link) return;
    const words = target.closest<HTMLElement>(".rd-words");
    if (one && words) toggle(words.dataset.note!);
  };
  const key = (e: KeyboardEvent) => {
    const words = (e.target as HTMLElement).closest<HTMLElement>(".rd-words[role]");
    if (words && e.target === words && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); toggle(words.dataset.note!); }
  };
  const over = (e: MouseEvent) => light((e.target as HTMLElement).closest<HTMLElement>("[data-note]")?.dataset.note);

  /** What stands beside a passage comes before it in the source. useColumn gives it its height. */
  const beside = (p: Passage) => !one && at(p.id).map((n) => <aside key={n.id} className="nt" data-note={n.id}><NoteBody note={n} /></aside>);
  const figure = (key: string): ReactNode => { const f = figures.get(key); return !one && f && <><div className="rd-fig"><Figure figure={f} notes={at(f.id)} press={false} lit={place.id} /></div>{beside(f)}</>; };
  const passage = (p: Passage) => {
    if (p.kind === "figure") return one && <Fragment key={p.id}><Figure figure={p} notes={at(p.id)} press lit={place.id} />{under(p)}</Fragment>;
    return <Fragment key={p.id}>{beside(p)}<Html className={`psg psg--${p.kind}`} html={marked(p.html, at(p.id), one)} id={`p-${p.id}`} tabIndex={-1} />{under(p)}</Fragment>;
  };
  const under = (p: Passage) => one && at(p.id).filter((n) => opened.has(n.id)).map((n) => <aside key={n.id} className="nt nt--under" data-note={n.id}><NoteBody note={n} /></aside>);
  const body = useMemo(() => paper.sections.map((s) => {
    const H = s.level === 2 ? "h2" : "h3";
    return (
      <section key={s.id} className={`sec sec--${/^\d/.test(s.id) ? "n" : s.id}`} data-section={s.id} aria-labelledby={`h-${s.id}`}>
        {figure(s.id)}
        <H id={`h-${s.id}`} tabIndex={-1}>{s.number && <span className="sec__n">{s.number}</span>}<span dangerouslySetInnerHTML={{ __html: s.title }} /></H>
        {s.passages.map(passage)}
      </section>
    );
  }), [paper, one, opened, place.id]);
  return (
    <>
      <div className="rd" ref={root} data-replies={place.r ? "" : undefined} onClick={click} onKeyDown={key} onMouseOver={over} onMouseLeave={() => light(undefined)}>
        <article className="rd-text">
          {figure("title")}
          <header className="rd-top">
            <h1 id="top">{paper.title.map((line, i) => <Fragment key={line}>{i > 0 && " "}<span>{line}</span></Fragment>)}</h1>
            <p className="rd-by"><b>{paper.author}</b> <span>{paper.date}</span></p>
            <p className="rd-how">{READ.press[0]}<a className="count" data-set="paid" data-tone="paid" href="#/?r=paid">23 of 60</a>{READ.press[1]}</p>
          </header>
          {body}
          {!one && <svg className="rd-ties" aria-hidden="true">{NOTES.map((n) => <path key={n.id} data-note={n.id} />)}</svg>}
        </article>
      </div>
      {place.r && <Open set={place.r} id={place.id} one={one} from={pressed} root={root} />}
    </>
  );
}
const sectionOf = (el: Element, p: Paper) => { const id = el.closest<HTMLElement>("[data-section]")?.dataset.section; return p.sections.find((s) => s.id === id); };
