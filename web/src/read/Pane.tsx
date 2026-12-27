// The pane beside the paper. It is about one passage: the one that the reader holds, or the one on the reading line. In a narrow window
// it is a sheet over the lower part, and there only while a passage is held. After the pane of the Frontier Essay Reader.
import { useEffect, useLayoutEffect, useRef, type MouseEvent, type PointerEvent, type RefObject } from "react";
import { PANE } from "../copy";
import { Replies } from "../evidence/Replies";
import { setOf, toneOf } from "../evidence/sets";
import { openReplies, read, show } from "../place";
import type { Passage, Tab } from "../types";
import { ContextTab, forget, leave, leftAt } from "./ContextTab";
import { CONTEXT, countsIn, repliesOf } from "./context";
import { hasSources, Sources } from "./Sources";
import { topicName } from "./topics";

const TABS: Tab[] = ["context", "replies", "sources"];
export const has = (p: Passage, t: Tab): boolean => (t === "context" ? !!CONTEXT[p.id] : t === "replies" ? !!repliesOf(p) : hasSources(p));

/** The counts of the paragraph in the pane, where it has several. They are the ones in its text, and either opens the replies. */
function Counts({ passage, now }: { passage: Passage; now: string }) {
  const all = countsIn(passage);
  if (all.length < 2) return null;
  return (
    <div className="counts" role="group" aria-label={PANE.counts}>
      {all.map((c) => <button key={c.set} type="button" className="counts__one" data-tone={toneOf(c.set)} aria-pressed={c.set === now} title={setOf(c.set)?.big.replace(/\{[kn]\}/g, "…")} onClick={() => openReplies(c.set, c.id, passage.id)}>{c.words}</button>)}
    </div>
  );
}

export interface PaneProps {
  passage: Passage; /** The name of its place, such as “Paragraph 14”. */ where: string;
  tab: Tab; set?: string; id?: string; source?: string; held: boolean; /** The held passage has left the window. */ away?: "above" | "below"; one: boolean;
  /** A link in a note to a place in the paper. */ onGo(at: string): void; onAuto(): void; onManual(): void; onReturn(): void; onClose(): void;
}
export function Pane({ passage: p, where, tab, set, id, source, held, away, one, onGo, onAuto, onManual, onReturn, onClose }: PaneProps) {
  const box = useRef<HTMLElement>(null), body = useRef<HTMLDivElement>(null), c = CONTEXT[p.id], shown = has(p, tab) ? tab : "context", replies = set ?? repliesOf(p)?.set;
  // Another passage or another tab starts at the top, except after a way back. The source that was asked for is in sight.
  useLayoutEffect(() => {
    const was = shown === "context" ? leftAt(p.id) : undefined;
    body.current!.scrollTop = was?.top ?? 0;
    if (!was) return;
    const used = setTimeout(forget);
    return () => clearTimeout(used);
  }, [p.id, shown]);
  useLayoutEffect(() => {
    const el = shown === "sources" && source ? body.current!.querySelector(`[data-src="${CSS.escape(source)}"]`) : null;
    if (!el) return;
    const a = el.getBoundingClientRect(), b = body.current!.getBoundingClientRect();
    if (a.bottom > b.bottom - 8) body.current!.scrollTop += Math.min(a.bottom - b.bottom + 12, a.top - b.top - 8);
    else if (a.top < b.top) body.current!.scrollTop += a.top - b.top - 8;
  }, [p.id, shown, source]);
  const keys = (e: React.KeyboardEvent) => {
    const open = TABS.filter((t) => has(p, t)), i = open.indexOf(shown), to = { ArrowRight: open[(i + 1) % open.length], ArrowLeft: open[(i - 1 + open.length) % open.length], Home: open[0], End: open.at(-1) }[e.key];
    if (!to) return;
    e.preventDefault(); show(to);
    box.current!.querySelector<HTMLElement>(`#tab-${to}`)?.focus({ preventScroll: true });
  };
  const follow = (e: MouseEvent) => {
    const link = (e.target as HTMLElement).closest<HTMLAnchorElement>("a[href^='#/']"), to = link && read(link.hash).at;
    if (!to || e.metaKey || e.ctrlKey || e.shiftKey || e.button) return;
    e.preventDefault(); leave(p.id, body.current!); onGo(to);
  };
  // The sheet follows the finger down, and closes when it has gone far or fast enough.
  const drag = useRef<{ y: number; t: number; on?: boolean } | null>(null);
  const start = (e: PointerEvent) => { drag.current = { y: e.clientY, t: e.timeStamp }; };
  const move = (e: PointerEvent) => {
    const d = drag.current;
    if (!d || (!d.on && e.clientY - d.y < 8)) return;
    if (!d.on) { d.on = true; box.current!.setPointerCapture(e.pointerId); }
    box.current!.style.translate = `0 ${Math.max(0, e.clientY - d.y)}px`;
  };
  const end = (e: PointerEvent) => {
    const d = drag.current; drag.current = null;
    if (!d?.on) return;
    const far = e.clientY - d.y, fast = far / Math.max(1, e.timeStamp - d.t);
    box.current!.style.translate = "";
    if (e.type === "pointerup" && (far > 90 || (far > 24 && fast > 0.5))) onClose();
  };
  return (
    <aside ref={box} className="pane" aria-label={PANE.label} data-at={p.id} data-topic={c?.topic} data-tab={shown} onPointerMove={one ? move : undefined} onPointerUp={one ? end : undefined} onPointerCancel={one ? end : undefined}>
      <div className="pane__top" onPointerDown={one ? start : undefined}>
        <div className="tabs" role="tablist" aria-label={PANE.tabs} onKeyDown={keys}>
          {TABS.map((t, i) => <button key={t} type="button" role="tab" id={`tab-${t}`} className="tabs__tab" aria-controls="notes" aria-selected={t === shown} aria-keyshortcuts={String(i + 1)} tabIndex={t === shown ? 0 : -1} disabled={!has(p, t)} title={has(p, t) ? undefined : PANE.none[t]} onClick={() => show(t)}>{PANE.tab[t]}</button>)}
        </div>
        <button type="button" className="pane__close" aria-label={PANE.close} title={PANE.close} onClick={onClose}><svg viewBox="0 0 12 12" width="13" height="13" aria-hidden="true"><path d="M2 2l8 8M10 2l-8 8" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg></button>
      </div>
      <div ref={body} className="pane__body" id="notes" role="tabpanel" aria-labelledby={`tab-${shown}`} tabIndex={-1} onClick={follow}>
        {shown === "context" && c && <ContextTab key={p.id} context={c} at={p.id} />}
        {shown === "replies" && replies && <div className="view view--replies"><Counts passage={p} now={replies} /><Replies set={replies} id={id} one={one} /></div>}
        {shown === "sources" && <Sources passage={p} lit={source} />}
      </div>
      <div className="pane__bar">
        <button type="button" className="pane__place" title={PANE.back(where)} onClick={onReturn}><span>{where}{away && <svg className="pane__away" viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d={away === "above" ? "M6 10.5v-9M2.5 5 6 1.5 9.5 5" : "M6 1.5v9M2.5 7 6 10.5 9.5 7"} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>}</span>{c && <span className="pane__topic">{topicName(c.topic)}</span>}</button>
        <div className="mode-switch" role="group" aria-label={PANE.mode}>
          <button type="button" className="mode-switch__side" aria-pressed={!held} title={PANE.autoTip} aria-keyshortcuts={held ? "Escape" : undefined} onClick={held ? onAuto : undefined}>{PANE.auto}</button>
          <button type="button" className="mode-switch__side" aria-pressed={held} title={PANE.manualTip} onClick={held ? undefined : onManual}>{PANE.manual}</button>
        </div>
      </div>
      {!one && <Level pane={box} at={p.id} />}
    </aside>
  );
}

/** A short mark on the edge of the pane at the height of the passage, so that the eye finds the one from the other. */
function Level({ pane, at }: { pane: RefObject<HTMLElement | null>; at: string }) {
  const mark = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const line = mark.current!, el = document.getElementById(`p-${at}`);
    if (!el) return;
    let asked = 0;
    const place = () => {
      asked = 0;
      const a = el.getBoundingClientRect(), b = pane.current!.getBoundingClientRect(), from = Math.max(a.top, b.top), to = Math.min(a.bottom, b.bottom);
      line.hidden = to - from < 4;
      line.style.top = `${from - b.top}px`; line.style.height = `${Math.max(0, to - from)}px`;
    };
    const ask = () => { asked ||= requestAnimationFrame(place); };
    const sizes = new ResizeObserver(ask);
    sizes.observe(el); sizes.observe(document.querySelector(".text")!);
    window.addEventListener("scroll", ask, { passive: true }); window.addEventListener("resize", ask);
    place();
    return () => { cancelAnimationFrame(asked); sizes.disconnect(); window.removeEventListener("scroll", ask); window.removeEventListener("resize", ask); };
  }, [pane, at]);
  return <span ref={mark} className="pane__level" aria-hidden="true" hidden />;
}
