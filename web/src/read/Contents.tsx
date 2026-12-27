// The left column: where the reader is, and the rest when they reach for it. After the contents of the Frontier Essay Reader.
// At rest it is one block: the section, and under it the topic of the passage in the pane, in the topic's colour. The sections and the
// topics fade in under it during a long scroll, while the pointer or the keyboard is in the column, and after a press on the block.
// The button beside the block keeps them there. The column is only as wide windows have it. In the others the bar has the sections.
import { useEffect, useRef, useState } from "react";
import { CONTENTS, READ } from "../copy";
import type { Paper, Section } from "../types";
import { CONTEXT } from "./context";
import type { Seat } from "./paper";
import { TOPICS, topicName, type TopicId } from "./topics";

type Keep = "open" | "shut" | null;
const KEY = "sponsorship-contents";
const stored = (): Keep => { try { const v = localStorage.getItem(KEY); return v === "open" || v === "shut" ? v : null; } catch { return null; } };
const store = (v: Keep) => { try { if (v) localStorage.setItem(KEY, v); else localStorage.removeItem(KEY); } catch { /* The choice lasts until the page closes. */ } };
/** How far one scroll goes before the list appears, how long it stays, and how close together the events of one scroll are. */
const TRAVEL = 250, LINGER = 1200, GESTURE = 260, SCROLLS = new Set(["ArrowDown", "ArrowUp", "PageDown", "PageUp", " ", "Home", "End"]);

function useScrolling(): [boolean, (on: boolean) => void] {
  const [on, set] = useState(false);
  useEffect(() => {
    let last = -Infinity, from = window.scrollY, quiet = 0;
    const input = (e: Event) => {
      if (e instanceof KeyboardEvent && !SCROLLS.has(e.key)) return;
      if (e.target instanceof Element && e.target.closest(".contents, .pane")) return;
      const now = performance.now();
      if (now - last > GESTURE) from = window.scrollY;
      last = now;
    };
    const scroll = () => {
      if (performance.now() - last > GESTURE) return;
      last = performance.now();
      if (Math.abs(window.scrollY - from) >= TRAVEL) set(true);
      clearTimeout(quiet); quiet = window.setTimeout(() => set(false), LINGER);
    };
    const names = ["wheel", "touchmove", "keydown"] as const;
    for (const n of names) window.addEventListener(n, input, { passive: true });
    window.addEventListener("scroll", scroll, { passive: true });
    return () => { for (const n of names) window.removeEventListener(n, input); window.removeEventListener("scroll", scroll); clearTimeout(quiet); };
  }, []);
  return [on, set];
}

/** The topics in the order of the paper, each with its passages. */
export function topicsIn(all: Map<string, Seat>): { id: TopicId; at: string[] }[] {
  const by = new Map<TopicId, string[]>();
  for (const id of all.keys()) { const t = CONTEXT[id]?.topic; if (t) by.set(t, [...(by.get(t) ?? []), id]); }
  return TOPICS.filter((t) => by.has(t.id)).map((t) => ({ id: t.id, at: by.get(t.id)! }));
}

export function Contents({ paper, all, at, onSection, onTopic, onOver }: { paper: Paper; all: Map<string, Seat>; at: string; onSection(s: Section): void; /** To the next passage of a topic, or the one before. */ onTopic(t: TopicId, back: boolean): void; onOver(t?: TopicId): void }) {
  const nav = useRef<HTMLElement>(null), seat = all.get(at)!, topic = CONTEXT[at]?.topic;
  const [scrolled, setScrolled] = useScrolling(), [inside, setInside] = useState(false), [focused, setFocused] = useState(false), [pressed, setPressed] = useState(false), [keep, setKeep] = useState<Keep>(stored);
  const passing = keep !== "open" && (pressed || (keep !== "shut" && (scrolled || inside || focused))), out = keep === "open" || passing;
  const settle = (next: Keep) => { setKeep(next); store(next); setPressed(false); setScrolled(false); setInside(false); setFocused(false); };
  useEffect(() => {
    if (!pressed) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape") { e.stopPropagation(); e.preventDefault(); setPressed(false); } };
    const away = (e: PointerEvent) => { if (!nav.current?.contains(e.target as Node)) setPressed(false); };
    window.addEventListener("keydown", key, true); document.addEventListener("pointerdown", away, true);
    return () => { window.removeEventListener("keydown", key, true); document.removeEventListener("pointerdown", away, true); };
  }, [pressed]);
  return (
    <nav ref={nav} className="contents" aria-label={CONTENTS.label} data-reveal={out || undefined} data-passing={passing || undefined}
      onPointerEnter={(e) => e.pointerType === "mouse" && setInside(true)} onPointerLeave={() => { setInside(false); onOver(undefined); }}
      onFocus={(e) => e.target.matches(":focus-visible") && setFocused(true)} onBlur={(e) => { if (!nav.current?.contains(e.relatedTarget as Node)) setFocused(false); }}>
      <div className="contents__hold">
        <button type="button" className="here" data-topic={topic} aria-expanded={out} aria-controls="contents-list" title={CONTENTS.tip} onClick={() => (keep === "open" ? settle("shut") : setPressed(!pressed))}>
          <span className="here__name">{seat.section.title}</span>
          {topic && <span className="here__topic">{topicName(topic)}</span>}
        </button>
        <button type="button" className="column-keep" aria-pressed={keep === "open"} aria-label={CONTENTS.keep} title={keep === "open" ? CONTENTS.shut : CONTENTS.keep} onClick={() => settle(keep === "open" ? "shut" : "open")}>
          <svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><rect x="2" y="3.75" width="16" height="12.5" rx="2.75" fill="none" stroke="currentColor" strokeWidth="1.5" /><path className="column-keep__bar" d="M6 7.25v5.5" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
        </button>
      </div>
      <div className="contents__list" id="contents-list" aria-hidden={!out || undefined} inert={!out || undefined}>
        <ol className="toc">
          {paper.sections.map((s) => <li key={s.id} data-level={s.level} data-current={s.id === seat.section.id || undefined}><a href={`#/${s.level === 3 ? `s${s.id}` : s.id}`} onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); setPressed(false); onSection(s); }}>{s.number && <i>{s.number}</i>}<span>{s.id === "abstract" ? READ.title : s.title}</span></a></li>)}
        </ol>
        <h2 className="contents__h">{CONTENTS.topics}</h2>
        <div className="topics" onPointerLeave={() => onOver(undefined)}>
          {topicsIn(all).map(({ id, at: list }) => {
            const i = list.indexOf(at);
            return <button key={id} type="button" className="topics__row" data-topic={id} data-now={i >= 0 || undefined} title={CONTENTS.topicTip} onPointerEnter={() => onOver(id)} onClick={(e) => onTopic(id, e.shiftKey)}><span className="topic__dot" /><span className="topics__label">{topicName(id)}</span><span className="topics__n">{i >= 0 ? `${i + 1} of ${list.length}` : list.length}</span></button>;
          })}
        </div>
      </div>
    </nav>
  );
}
