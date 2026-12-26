// The paper on the left, and its figures and notes on the right, each level with the words that it belongs to.
// In a narrow window there is one column: the figures stand where the paper has them, and the marked words open their note.
import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type MouseEvent, type KeyboardEvent, type ReactNode } from "react";
import { flushSync } from "react-dom";
import { READ } from "../copy";
import { goTo, openReplies, read, usePlace } from "../place";
import { reducedMotion } from "../theme";
import type { Note, Paper, Passage, Section } from "../types";
import { marked } from "./mark";
import { Figure, Html, NoteBody } from "./Notes";
import { figureAt, NOTES } from "./paper";
import { Open } from "./Open";
import { useColumn } from "./useColumn";
import { countAt, ONE_COLUMN, useMoves } from "./move";
import { keepSpot, spotNow } from "./spot";

/** The tables that are as wide as both columns. */
const WIDE_TABLES = new Set(["2"]);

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

  /** The replies are open beside the text, and cover what is as wide as both columns. */
  const asleep = useRef(false), opener = useRef<HTMLElement | null>(null);
  useColumn(root, !one, asleep);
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
  // While the replies are open beside the text, its wide parts are as narrow as the text. What the reader looks at stays where it is.
  useLayoutEffect(() => {
    const on = !!place.r && !one, el = root.current!;
    if (on === el.hasAttribute("data-narrow")) return;
    const seen = (x?: Element | null) => { const b = x?.getBoundingClientRect(); return !!b && b.bottom > 0 && b.top < window.innerHeight; };
    if (on) opener.current = pressed.current;
    const s = spotNow(el), keep = seen(opener.current) ? opener.current : s && document.getElementById(s.id), top = keep?.getBoundingClientRect().top ?? 0;
    asleep.current = on;
    el.toggleAttribute("data-narrow", on);
    if (keep) window.scrollBy({ top: keep.getBoundingClientRect().top - top, behavior: "instant" });
  }, [place.r, one]);
  useMoves(root, one);
  // The place in the text is found again when the width of the window changes, with the lit count in sight if the replies are open.
  useEffect(() => {
    const el = root.current!, kept = keepSpot(el, () => {
      const lit = el.querySelector(".count[data-open]"), panel = document.querySelector(".op"), box = lit?.getBoundingClientRect();
      if (!box || !panel) return;
      const low = window.matchMedia(ONE_COLUMN).matches ? document.querySelector(".op-frame")!.getBoundingClientRect().top : window.innerHeight, high = document.querySelector(".topbar")!.getBoundingClientRect().height;
      if (box.top < high || box.bottom > low) window.scrollBy({ top: (box.top + box.bottom) / 2 - (high + low) / 2, behavior: "instant" });
    });
    return kept.stop;
  }, []);
  // A note that opens below the window is brought into it, as far as the pressed words allow.
  const asked = useRef<HTMLElement | null>(null);
  useLayoutEffect(() => {
    const words = asked.current, note = words && root.current!.querySelector<HTMLElement>(`.nt[data-note="${CSS.escape(words.dataset.note!)}"]`);
    asked.current = null;
    if (!words?.isConnected || !note) return;
    const unit = parseFloat(getComputedStyle(document.documentElement).fontSize), box = note.getBoundingClientRect(), bar = document.querySelector(".topbar")!.getBoundingClientRect().height;
    // The drawing of a note arrives after its heading, so the height that is wanted is a fixed one.
    const need = box.top + 10 * unit - window.innerHeight, room = words.getClientRects()[0].top - bar - 0.75 * unit;
    if (need > 0 && room > 0) window.scrollBy({ top: Math.min(need, room), behavior: reducedMotion() ? "instant" : "smooth" });
  }, [opened]);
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
      if (to) goTo(to, s ? where(s) : "", spotNow(root.current!));
      return;
    }
    if (link) return;
    const words = target.closest<HTMLElement>(".rd-words");
    if (one && words) { asked.current = words; toggle(words.dataset.note!); }
  };
  const key = (e: KeyboardEvent) => {
    const words = (e.target as HTMLElement).closest<HTMLElement>(".rd-words[role]");
    if (words && e.target === words && (e.key === "Enter" || e.key === " ")) { e.preventDefault(); asked.current = words; toggle(words.dataset.note!); }
  };
  const over = (e: MouseEvent) => light((e.target as HTMLElement).closest<HTMLElement>("[data-note]")?.dataset.note);

  /** What stands beside a passage comes before it in the source. useColumn gives it its height. */
  const beside = (p: Passage) => !one && at(p.id).map((n) => <aside key={n.id} className="nt" data-note={n.id} data-at={n.at}><NoteBody note={n} /></aside>);
  const figure = (key: string): ReactNode => { const f = figures.get(key); return !one && f && <><div className="rd-fig"><Figure figure={f} notes={at(f.id)} press={false} lit={place.id} /></div>{beside(f)}</>; };
  const passage = (p: Passage) => {
    if (p.kind === "figure") return one && <Fragment key={p.id}><Figure figure={p} notes={at(p.id)} press lit={place.id} />{under(p)}</Fragment>;
    return <Fragment key={p.id}>{beside(p)}<Html className={`psg psg--${p.kind}${WIDE_TABLES.has(p.n ?? "") && p.kind === "table" ? " psg--wide" : ""}`} data-before={after.get(p.id)} html={marked(p.html, at(p.id), one)} id={`p-${p.id}`} tabIndex={-1} />{under(p)}</Fragment>;
  };
  /** The passage after a figure, with the number of the figure. */
  const after = useMemo(() => new Map(paper.sections.flatMap((s) => s.passages.flatMap((p, i) => (p.kind === "figure" && s.passages[i + 1] ? [[s.passages[i + 1].id, p.n!] as const] : [])))), [paper]);
  const under = (p: Passage) => one && at(p.id).filter((n) => opened.has(n.id)).map((n) => <aside key={n.id} className="nt nt--under" data-note={n.id} data-at={n.at}><NoteBody note={n} /></aside>);
  const body = useMemo(() => paper.sections.map((s) => {
    const H = s.level === 2 ? "h2" : "h3";
    return (
      <section key={s.id} className={`sec sec--${/^\d/.test(s.id) ? "n" : s.id}`} data-section={s.id} aria-labelledby={`h-${s.id}`}>
        {figure(s.id)}
        <H id={`h-${s.id}`} tabIndex={-1}>{s.number && <span className="sec__n">{s.number}</span>}<span dangerouslySetInnerHTML={{ __html: s.title }} /></H>
        {s.id === "ref" ? <div className="refs"><div>{s.passages.slice(0, Math.ceil(s.passages.length / 2)).map(passage)}</div><div>{s.passages.slice(Math.ceil(s.passages.length / 2)).map(passage)}</div></div> : s.passages.map(passage)}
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
            <p className="rd-how">{READ.press[0]}<a className="count" data-set="paid" data-tone="paid" href="#/?r=paid">23 of 60</a>{READ.press[1]}{one && ` ${READ.dotted}`}</p>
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
