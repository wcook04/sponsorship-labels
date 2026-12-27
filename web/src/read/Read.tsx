// The paper with one passage lit, and the pane that is about it. In a wide window the sections and topics stand on the left.
import { Fragment, memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type MouseEvent } from "react";
import { flushSync } from "react-dom";
import { PANE, READ } from "../copy";
import { passageOf } from "../evidence/old";
import { FIGURES } from "../figures";
import { goTo, hold, left, ONE_COLUMN, openReplies, openSource, read, release, show, tabOf, usePlace } from "../place";
import { reducedMotion } from "../theme";
import type { Paper, Section, Tab } from "../types";
import { Contents, topicsIn } from "./Contents";
import { CONTEXT, repliesOf } from "./context";
import { fades, usePointed } from "./guide";
import { Html } from "./Html";
import { marked } from "./mark";
import { beginning, useMoves } from "./move";
import { Pane } from "./Pane";
import { seats, type Seat } from "./paper";
import { goToSpot, keepSpot, spotNow } from "./spot";
import type { TopicId } from "./topics";
import { barFoot, useAway, useFollow } from "./useFollow";

function useMedia(query: string, print = false): boolean {
  const [on, set] = useState(() => window.matchMedia(query).matches);
  useEffect(() => {
    const media = window.matchMedia(query), change = () => set(media.matches), before = () => flushSync(() => set(true));
    media.addEventListener("change", change);
    if (print) { window.addEventListener("beforeprint", before); window.addEventListener("afterprint", change); }
    return () => { media.removeEventListener("change", change); window.removeEventListener("beforeprint", before); window.removeEventListener("afterprint", change); };
  }, [query, print]);
  return on;
}
const placeName = (s: Seat): string => (s.n ? PANE.paragraph(s.n) : s.passage.kind === "ref" ? PANE.reference(s.passage.id.slice(4)) : `${s.passage.kind === "figure" ? "Figure" : "Table"} ${s.passage.n}`);

/** One passage, with its number in the margin. Its topic gives the number, the bar and the wash their colour. */
const Block = memo(function Block({ seat: { passage: p, n }, lit }: { seat: Seat; lit?: string }) {
  const c = CONTEXT[p.id], html = marked(p.html, (c?.points ?? []).flatMap((x, i) => (x.words ? [{ id: `${p.id}-${i}`, words: x.words }] : []))), Drawing = p.kind === "figure" ? FIGURES[p.n!] : undefined;
  const number = n && <button type="button" className="blk__n" aria-label={PANE.open(n)} data-hold={p.id}>{n}</button>;
  if (p.kind === "figure") return <figure className="blk fig" id={`p-${p.id}`} data-n={p.n} data-topic={c?.topic} tabIndex={-1}>{Drawing && <Drawing lit={lit} />}<Html as="figcaption" className="fig__caption" html={html} /></figure>;
  return <div className={`blk blk--${p.kind}`} id={`p-${p.id}`} data-topic={c?.topic} tabIndex={-1}>{number}<Html className={`psg psg--${p.kind}`} html={html} /></div>;
});

/** While a step of a guide is pointed at, the marks of the figure that it is not about are faint. */
function Fades() { const on = usePointed(); return on ? <style>{fades(on)}</style> : null; }

/** How a passage came to be held by the keyboard, so that Escape gives the focus back. */
let byKeys = false;
window.addEventListener("keydown", () => { byKeys = true; }, true);
window.addEventListener("pointerdown", () => { byKeys = false; }, true);

export function Read({ paper, where }: { paper: Paper; where(s: Section): string }) {
  const place = usePlace(), one = useMedia(ONE_COLUMN, true), wide = useMedia("(min-width: 87.41em)"), root = useRef<HTMLDivElement>(null);
  const all = useMemo(() => seats(paper), [paper]), [alone, setAlone] = useState(false), [over, setOver] = useState<TopicId>();
  // An address may name a section, or a set of replies alone.
  const asked = place.at ?? (place.r ? passageOf(place.r) : undefined), held = asked && all.has(asked) ? asked : undefined;
  // A passage that the reader lets go of stays in the pane until they scroll.
  const follow = useFollow(root, !one) ?? "abstract", [kept, setKept] = useState<string>(), at = held ?? (one || alone ? undefined : (kept ?? follow)), seat = at ? all.get(at)! : undefined;
  const away = useAway(one ? undefined : held), here = at && !away ? at : follow;
  const tab: Tab = tabOf(place), hidden = !seat || (alone && !one);
  const own = seat && repliesOf(seat.passage), set = place.r ?? own?.set, opener = useRef<HTMLElement | null>(null);

  useMoves(root);
  useEffect(() => keepSpot(root.current!).stop, []);
  // A place that is asked for by an address or a link brings the pane back.
  useEffect(() => { if (held) setAlone(false); }, [held, place.r, place.t]);

  useEffect(() => {
    if (!kept) return;
    const go = () => setKept(undefined);
    window.addEventListener("scroll", go, { passive: true, once: true });
    return () => window.removeEventListener("scroll", go);
  }, [kept]);

  useLayoutEffect(() => {
    const el = at && !hidden ? document.getElementById(`p-${at}`) : null;
    el?.setAttribute("data-lit", held ? "held" : "follow");
    return () => el?.removeAttribute("data-lit");
  }, [at, held, hidden]);
  // The count whose replies are in the pane is filled.
  useLayoutEffect(() => {
    if (!at || hidden || tab !== "replies") return;
    const now = [...document.getElementById(`p-${at}`)!.querySelectorAll<HTMLElement>(".count")].filter((x) => x.dataset.set === set);
    for (const x of now) x.setAttribute("data-open", "");
    return () => { for (const x of now) x.removeAttribute("data-open"); };
  }, [at, hidden, tab, set]);

  /** Moves a passage to the reading line, or to the top where it is long. */
  const bring = useCallback((id: string, smooth = false) => {
    const el = document.getElementById(`p-${id}`);
    if (!el) return;
    const b = el.getBoundingClientRect(), from = beginning(el), tall = b.bottom - from, top = barFoot(), high = (one && document.querySelector(".pane") ? window.innerHeight * 0.5 : window.innerHeight) - top;
    window.scrollBy({ top: from - top - Math.max(24, Math.min(high * 0.3 - 10, (high - tall) / 2)), behavior: smooth && !reducedMotion() ? "smooth" : "instant" });
  }, [one]);
  /** When the last step was made. While the page still moves to a passage, the next step counts from it. */
  const stepped = useRef(-Infinity);
  const step = (by: 1 | -1, list = [...all.keys()]) => {
    const order = [...all.keys()], from = order.indexOf(performance.now() - stepped.current < 900 && held ? held : here), these = list.map((x) => order.indexOf(x));
    const to = by > 0 ? (these.find((i) => i > from) ?? these[0]) : (these.findLast((i) => i < from) ?? these.at(-1)!);
    stepped.current = performance.now();
    hold(order[to]); bring(order[to], true);
  };

  // On a phone the passage moves up to the bar when it is pressed, so that the sheet leaves as much of it in sight as it can, and in a
  // long passage what was pressed stays in sight, also when the sheet grows. The page goes back when the sheet closes. `down` is the
  // place in the page that was pressed, `from` where the page was before, and `to` where it was put. A scroll by the reader ends this.
  const press = useRef<{ from: number; to: number; down: number; fitted?: string } | undefined>(undefined), sheet = one && !!seat;
  const pressed = (e: MouseEvent) => {
    if (!one) return;
    const b = (e.target as HTMLElement).getBoundingClientRect(), y = window.scrollY, was = press.current;
    press.current = { from: was?.from ?? y, to: y, down: y + (e.clientY || b.top + b.height / 2) };
  };
  useEffect(() => {
    if (!one) return;
    const drop = () => { press.current = undefined; }, scroll = () => { if (press.current && Math.abs(window.scrollY - press.current.to) > 3) drop(); };
    // Back closes the sheet, and the page goes back. Any other step through the history has its own place (move.ts).
    let had = left().sheet;
    const place = () => { had = left().sheet; }, pop = () => { const closes = had && !left().sheet; place(); if (!closes) drop(); };
    const all: [string, () => void][] = [["scroll", scroll], ["place", place], ["popstate", pop], ["go", drop], ["resize", drop]];
    for (const [e, f] of all) window.addEventListener(e, f, { capture: true, passive: true });
    return () => { for (const [e, f] of all) window.removeEventListener(e, f, { capture: true }); };
  }, [one]);
  useLayoutEffect(() => {
    if (!sheet) return;
    const pane = document.querySelector<HTMLElement>(".pane")!, el = document.getElementById(`p-${at}`)!;
    const fit = () => {
      const m = press.current, high = barFoot(), low = window.innerHeight - pane.offsetHeight, b = el.getBoundingClientRect();
      if (!m) return;
      const y = m.down - window.scrollY;
      if (y < b.top - 12 || y > b.bottom + 12 || (b.top >= high && b.bottom <= low) || (m.fitted === at && y > high && y < low - 32)) return;
      const top = b.top - high - 14;
      window.scrollBy({ top: y - top > low - 32 ? y - (high + low) / 2 : top, behavior: "instant" });
      m.to = window.scrollY; m.fitted = at;
    };
    fit();
    const sizes = new ResizeObserver(fit);
    sizes.observe(pane);
    return () => sizes.disconnect();
  }, [sheet, at, tab, set]);
  useLayoutEffect(() => {
    if (!sheet) return;
    // The room below the text goes with the sheet, so the page may already have moved by itself.
    return () => { const m = press.current; press.current = undefined; if (m) window.scrollTo({ top: m.from, behavior: "instant" }); };
  }, [sheet]);
  /** Changes the columns. The passage that the reader is on stays where it is, or the top line of the window where it began above that. */
  const turn = (change: () => void) => {
    const el = document.getElementById(`p-${here}`)!, top = el.getBoundingClientRect().top, spot = top > barFoot() + 4 && top < window.innerHeight ? { id: el.id, letter: 0, top, width: window.innerWidth } : spotNow(root.current!);
    flushSync(change); goToSpot(spot);
    // The figures take their new sizes a moment later. A scroll by the reader ends this.
    let y = window.scrollY;
    const sizes = new ResizeObserver(() => { if (Math.abs(window.scrollY - y) > 2) return sizes.disconnect(); goToSpot(spot); y = window.scrollY; });
    sizes.observe(root.current!); window.setTimeout(() => sizes.disconnect(), 500);
  };

  const letGo = () => { if (!one && !away) setKept(held); release(); const to = opener.current; opener.current = null; if (to?.isConnected) to.focus({ preventScroll: true }); };
  /** After a press by the keyboard the focus goes to the pane. */
  const enter = (from: HTMLElement) => { if (!byKeys) return; opener.current = from; requestAnimationFrame(() => document.querySelector<HTMLElement>(".pane__body")?.focus({ preventScroll: true })); };
  const click = (e: MouseEvent) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    const target = e.target as HTMLElement, link = target.closest<HTMLAnchorElement>("a"), blk = target.closest<HTMLElement>(".blk"), id = blk?.id.slice(2);
    if (link?.dataset.set) { e.preventDefault(); openReplies(link.dataset.set, link.dataset.case, id ?? read(link.hash).at); return enter(link); }
    if (link?.hash.startsWith("#/") && link.pathname === window.location.pathname) {
      e.preventDefault();
      const to = read(link.hash).at;
      if (to?.startsWith("ref.") && id) { openSource(to, id); return enter(link); }
      const s = paper.sections.find((x) => x.id === link.closest<HTMLElement>("[data-section]")?.dataset.section);
      // The passage that the link is in is held when the reader comes back.
      if (to) { if (id && !one) hold(id); goTo(to, id ? placeName(all.get(id)!) : s ? where(s) : "", spotNow(root.current!)); }
      return;
    }
    const number = target.closest<HTMLElement>("[data-hold]");
    if (number) { hold(number.dataset.hold!); setAlone(false); return enter(number); }
    if (link || target.closest("button, [role='slider']") || window.getSelection()?.isCollapsed === false) return;
    if (!id) { if (one) letGo(); return; }
    if (one && id === held) return letGo();
    hold(id);
  };
  // The words of a point and the point itself light each other.
  const light = (e: MouseEvent) => { const id = (e.target as HTMLElement).closest<HTMLElement>("[data-note]")?.dataset.note; for (const el of document.querySelectorAll<HTMLElement>("[data-note]")) el.toggleAttribute("data-on", !!id && el.dataset.note === id); };

  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const on = (where: string) => e.target instanceof Element && !!e.target.closest(where);
      if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey || on("[role='menu']")) return;
      if (e.key === "Escape") { if (held && !document.querySelector(".topbar__back, .where__list")) { e.preventDefault(); letGo(); } return; }
      // The arrows belong to the tabs and to the squares while one of them has the focus.
      if (e.key.startsWith("Arrow") && on("[role='tablist'], [role='slider'], .ev-squares")) return;
      const t = ({ 1: "context", 2: "replies", 3: "sources" } as Record<string, Tab>)[e.key];
      if (t && seat) show(t); else if (e.key === "j" || e.key === "ArrowRight") step(1); else if (e.key === "k" || e.key === "ArrowLeft") step(-1); else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });

  const lit = seat?.passage.kind === "figure" ? place.id : undefined;
  const body = useMemo(() => paper.sections.map((s) => {
    const H = s.level === 2 ? "h2" : "h3";
    return (
      <section key={s.id} className={`sec sec--${/^\d/.test(s.id) ? "n" : s.id}`} data-section={s.id} aria-labelledby={`h-${s.id}`}>
        <H id={`h-${s.id}`} tabIndex={-1}>{s.number && <span className="sec__n">{s.number}</span>}<span dangerouslySetInnerHTML={{ __html: s.title }} /></H>
        {s.passages.map((p) => <Block key={p.id} seat={all.get(p.id)!} lit={p.id === held ? lit : undefined} />)}
      </section>
    );
  }), [paper, all, held, lit]);
  return (
    <div className="read" data-alone={(alone && !one) || undefined} data-over={over} onMouseOver={light}>
      {wide && <Contents paper={paper} all={all} at={here} onOver={setOver} onSection={(s) => goTo(s.level === 3 ? `s${s.id}` : s.id, where(all.get(follow)!.section), spotNow(root.current!))} onTopic={(t, back) => { setAlone(false); step(back ? -1 : 1, topicsIn(all).find((x) => x.id === t)!.at); }} />}
      <article className="text" ref={root} onClickCapture={pressed} onClick={click}>
        <header className="top">
          <h1 id="top">{paper.title.map((line, i) => <Fragment key={line}>{i > 0 && " "}<span>{line}</span></Fragment>)}</h1>
          <p className="top__by"><b>{paper.author}</b> <span>{paper.date}</span></p>
          <p className="top__how">{one ? READ.tap : READ.press} {READ.ai}</p>
        </header>
        {body}
      </article>
      {!hidden && <Pane passage={seat.passage} where={placeName(seat)} tab={tab} set={set} id={place.id ?? (place.r ? undefined : own?.id)} source={place.s} held={!!held} away={away} one={one}
        onGo={(to) => { if (!one) hold(at!); goTo(to, placeName(seat), spotNow(root.current!)); }}
        onAuto={() => { if (away) opener.current = null; letGo(); }} onManual={() => hold(at!)} onReturn={() => bring(at!, true)} onClose={() => { if (one) letGo(); else turn(() => { if (held) release(); setAlone(true); }); }} />}
      {alone && !one && <button type="button" className="pane-open" onClick={() => turn(() => setAlone(false))}>{PANE.notes}</button>}
      <Fades />
      {over && <style>{`.blk[data-topic="${over}"]::before { opacity: 1 !important; }`}</style>}
    </div>
  );
}
