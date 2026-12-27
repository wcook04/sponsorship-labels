// One line across the top: Will Cook's plait and name, the site's mark and name, the section in sight, and the links to the files.
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { ADDRESS, AUTHOR, READ, SHELL, SITE_NAME } from "./copy";
import { goTo, usePlace } from "./place";
import { spotNow } from "./read/spot";
import { SiteMark } from "./SiteMark";
import { setScheme, useScheme } from "./theme";
import type { Paper, Section } from "./types";

/** The PDF, the supplement and the data. */
const FILES: [words: string, to: string][] = [[READ.pdf, `${import.meta.env.BASE_URL}paper.pdf`], [READ.supplement, `${import.meta.env.BASE_URL}supplement.pdf`], [READ.data, ADDRESS.data]];

/** What the bar and the way back call a section where there is little room. */
export const short = (s: Section): string => (s.number ? READ.section(s.number) : s.id === "abstract" ? READ.abstract : s.id === "methods" ? READ.methods : s.title);

/** Goes to a passage from the bar. */
const leave = (at: string, now: Section) => goTo(at, short(now), spotNow(document.querySelector<HTMLElement>(".text")!));

const addressOf = (s: Section): string => (s.level === 3 ? `s${s.id}` : s.id);

/** The section that the reader is in, once the title has scrolled away: that of the lit passage, or of the reading line while that passage is out of the window. */
function useSection(paper?: Paper): Section | undefined {
  const [id, set] = useState<string>();
  useEffect(() => {
    if (!paper) return;
    let asked = 0;
    const look = () => {
      asked = 0;
      const line = window.innerHeight * 0.3, title = document.getElementById("top");
      let now: string | undefined;
      if (title && title.getBoundingClientRect().bottom < 60) for (const el of document.querySelectorAll<HTMLElement>("[data-section]")) if (el.getBoundingClientRect().top <= line || !now) now = el.dataset.section;
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4 && now) now = paper.sections.at(-1)!.id;
      const lit = document.querySelector<HTMLElement>(".blk[data-lit]"), at = lit?.getBoundingClientRect();
      if (now && at && at.bottom > 60 && at.top < window.innerHeight) now = lit!.closest<HTMLElement>("[data-section]")?.dataset.section ?? now;
      set(now);
    };
    const ask = () => { asked ||= requestAnimationFrame(look); };
    look();
    const seen = new MutationObserver(ask); seen.observe(document.body, { subtree: true, attributeFilter: ["data-lit"] });
    window.addEventListener("scroll", ask, { passive: true }); window.addEventListener("resize", ask);
    return () => { cancelAnimationFrame(asked); seen.disconnect(); window.removeEventListener("scroll", ask); window.removeEventListener("resize", ask); };
  }, [paper]);
  return paper?.sections.find((s) => s.id === id);
}

function Sections({ paper, now }: { paper: Paper; now: Section }) {
  const [open, setOpen] = useState(false), button = useRef<HTMLButtonElement>(null), menu = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { if (open) menu.current?.querySelector<HTMLElement>("[aria-current]")?.focus({ preventScroll: true }); }, [open]);
  useEffect(() => {
    if (!open) return;
    const outside = (e: globalThis.PointerEvent) => { if (!menu.current?.contains(e.target as Node) && !button.current?.contains(e.target as Node)) setOpen(false); };
    const key = (e: KeyboardEvent) => {
      const items = [...menu.current!.querySelectorAll<HTMLElement>("a")].filter((a) => a.offsetParent), i = items.indexOf(document.activeElement as HTMLElement);
      if (e.key === "Escape") { setOpen(false); button.current?.focus({ preventScroll: true }); }
      else if (e.key === "ArrowDown") items[(i + 1) % items.length].focus();
      else if (e.key === "ArrowUp") items[(i - 1 + items.length) % items.length].focus();
      else if (e.key === "Tab") return setOpen(false);
      else return;
      e.preventDefault(); e.stopPropagation();
    };
    document.addEventListener("pointerdown", outside); window.addEventListener("keydown", key, true);
    return () => { document.removeEventListener("pointerdown", outside); window.removeEventListener("keydown", key, true); };
  }, [open]);
  const go = (s: Section) => (e: React.MouseEvent) => { e.preventDefault(); setOpen(false); leave(addressOf(s), now); };
  return (
    <div className="where">
      <button ref={button} type="button" className="where__now" aria-haspopup="menu" aria-expanded={open} aria-label={`${READ.sections}: ${short(now)}`} onClick={() => setOpen(!open)}>
        <span className="where__long">{now.number && <i>{now.number}</i>}<span>{now.title}</span></span>
        <span className="where__short">{now.id === "abstract" ? now.title : short(now)}</span>
        <svg viewBox="0 0 12 12" className="where__arrow" aria-hidden="true"><path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
      {open && (
        <div ref={menu} className="where__list" role="menu" aria-label={READ.sections}>
          {paper.sections.map((s) => <a key={s.id} role="menuitem" href={`#/${addressOf(s)}`} data-level={s.level} aria-current={s.id === now.id ? "location" : undefined} onClick={go(s)}><i>{s.number}</i><span>{s.id === "abstract" ? READ.title : s.title}</span></a>)}
          <div className="where__files">{FILES.map(([words, to]) => <a key={to} role="menuitem" href={to}><i /><span>{words}</span></a>)}</div>
        </div>
      )}
    </div>
  );
}

export function TopBar({ paper }: { paper?: Paper }) {
  const scheme = useScheme(), now = useSection(paper);
  const place = usePlace(), left = (window.history.state as { from?: string } | null)?.from, [passed, setPassed] = useState(false);
  // The way back is there until the reader has read on for more than a window.
  useEffect(() => {
    setPassed(false);
    if (left === undefined) return;
    let start: number | undefined;
    const look = () => { start ??= window.scrollY; if (Math.abs(window.scrollY - start) > window.innerHeight * 1.2) setPassed(true); };
    const first = requestAnimationFrame(() => { start = window.scrollY; window.addEventListener("scroll", look, { passive: true }); });
    return () => { cancelAnimationFrame(first); window.removeEventListener("scroll", look); };
  }, [place, left]);
  const from = passed ? undefined : left;
  // Escape goes back too, unless the list of sections is open and takes it.
  useEffect(() => {
    if (from === undefined) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape" && !e.defaultPrevented && !document.querySelector(".where__list")) { e.preventDefault(); window.history.back(); } };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [from]);
  const base = import.meta.env.BASE_URL;
  return (
    <header className="topbar" data-back={from !== undefined ? "" : undefined}>
      {/* First in the order of the keyboard. It stands after the section. */}
      {from !== undefined && <button type="button" className="topbar__back" aria-keyshortcuts="Escape" onClick={() => window.history.back()}><svg viewBox="0 0 16 16" aria-hidden="true"><path d="M13 8H3.5M7.5 3.8 3.3 8l4.2 4.2" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>{READ.back(from)}</button>}
      <span className="fam-lockup">
        <a className="fam-lockup__home topbar__owner" href={ADDRESS.home} rel="author" aria-label={SHELL.home} title={SHELL.homeSays}>
          <img src={`${base}plectis.svg`} alt="" width={24} height={24} />
          <span className="fam-lockup__owner" translate="no">{AUTHOR}</span>
        </a>
        <span className="fam-lockup__rule topbar__rule" aria-hidden="true" />
        <a className="fam-lockup__site topbar__mark" href="#/" translate="no" aria-label={SITE_NAME} title={SITE_NAME} onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey || !now) return; e.preventDefault(); leave("abstract", now); }}>
          <SiteMark />
          <span className="fam-lockup__name topbar__name">{SITE_NAME}</span>
        </a>
      </span>
      {paper && now && <Sections paper={paper} now={now} />}
      <nav className="topbar__views" aria-label={READ.files}>
        {FILES.map(([words, to]) => <a key={to} className="topbar__view" data-file={words.toLowerCase()} href={to}>{words}</a>)}
        <button type="button" className="control control--plain topbar__scheme" onClick={() => setScheme(scheme === "dark" ? "light" : "dark")} aria-label={scheme === "dark" ? SHELL.toLight : SHELL.toDark} title={scheme === "dark" ? SHELL.light : SHELL.dark}>
          <svg viewBox="0 0 16 16" aria-hidden="true">
            {scheme === "dark" ? (
              <g fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round">
                <circle cx="8" cy="8" r="3" />
                <path d="M8 1.5v1.6M8 12.9v1.6M1.5 8h1.6M12.9 8h1.6M3.4 3.4l1.1 1.1M11.5 11.5l1.1 1.1M3.4 12.6l1.1-1.1M11.5 4.5l1.1-1.1" />
              </g>
            ) : (
              <path d="M13 9.6A5.6 5.6 0 0 1 6.4 3a5.6 5.6 0 1 0 6.6 6.6z" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
            )}
          </svg>
        </button>
      </nav>
    </header>
  );
}
