// Measures the text and gives the figures and notes their heights in the second column (column.ts), and draws the thin line that
// joins each note to the line of its words.
import { useLayoutEffect, type RefObject } from "react";
import { arrange, type Item } from "./column";

export function useColumn(root: RefObject<HTMLElement | null>, on: boolean): void {
  useLayoutEffect(() => {
    const text = root.current?.querySelector<HTMLElement>(".rd-text");
    if (!on || !text) return;
    const beside = [...text.querySelectorAll<HTMLElement>(".rd-fig, .nt")], figureOf = new Map<string, HTMLElement[]>();
    // A note about a caption stands directly under its figure, and the two are placed as one.
    const caption = (el: HTMLElement) => el.matches(".nt") ? text.querySelector(`.fig .rd-words[data-note="${CSS.escape(el.dataset.note!)}"]`)?.closest<HTMLElement>(".fig")!.dataset.n : undefined;
    for (const el of beside) { const n = caption(el); if (n) figureOf.set(n, [...(figureOf.get(n) ?? []), el]); }
    const own = new Set([...figureOf.values()].flat());
    const place = () => {
      const unit = parseFloat(getComputedStyle(document.documentElement).fontSize), top = text.getBoundingClientRect().top, y = (el: Element) => el.getBoundingClientRect().top - top;
      const notes: Item[] = [], figures: Item[] = [], lines = new Map<string, number>();
      const h1 = y(text.querySelector("h1")!), sections = [...text.querySelectorAll<HTMLElement>(".sec")];
      for (const el of beside) {
        if (el.matches(".rd-fig")) {
          const n = el.querySelector<HTMLElement>(".fig")!.dataset.n!, sec = el.closest<HTMLElement>(".sec"), height = el.offsetHeight + (figureOf.get(n) ?? []).reduce((sum, x) => sum + x.offsetHeight + 0.9 * unit, 0);
          if (!sec) { figures.push({ id: `f${n}`, want: h1 - 0.6 * unit, height, until: 0, fixed: true }); continue; }
          // A figure belongs to its section and the parts of it.
          let last = sec;
          for (const s of sections.slice(sections.indexOf(sec) + 1)) { if (s.querySelector(":scope > h2")) break; last = s; }
          const want = y(sec.querySelector(":scope > h2")!) - 0.1 * unit;
          figures.push({ id: `f${n}`, want, height, until: Math.max(want, y(last) + last.offsetHeight - Math.min(height * 0.6, 14 * unit)) });
        } else if (!own.has(el)) {
          const id = el.dataset.note!, words = text.querySelector(`.rd-words[data-note="${CSS.escape(id)}"]`)?.getClientRects()[0];
          // A note whose words are not found stands beside the passage after it.
          const line = words ? words.top - top + words.height / 2 : y(el.parentElement!.querySelector(`.nt[data-note="${CSS.escape(id)}"] ~ .psg`) ?? el.parentElement!) + 0.9 * unit;
          if (words) lines.set(id, line);
          notes.push({ id, want: line - 0.72 * unit, height: el.offsetHeight });
        }
      }
      const at = arrange(notes, figures, 1.35 * unit, unit);
      for (const [n, under] of figureOf) {
        let y = at.get(`f${n}`)! + text.querySelector<HTMLElement>(`.rd-fig:has(> [data-n="${n}"])`)!.offsetHeight;
        for (const el of under) { y += 0.9 * unit; at.set(el.dataset.note!, y); y += el.offsetHeight; }
      }
      let foot = 0;
      for (const el of beside) {
        const id = el.dataset.note ?? `f${el.querySelector<HTMLElement>(".fig")!.dataset.n}`, to = at.get(id)!;
        el.style.top = `${to}px`;
        foot = Math.max(foot, to + el.offsetHeight);
      }
      text.style.minHeight = `${foot + 2 * unit}px`;
      const gap = text.querySelector(".rd-ties")!.clientWidth;
      for (const path of text.querySelectorAll<SVGPathElement>(".rd-ties path")) {
        const from = lines.get(path.dataset.note!), to = (at.get(path.dataset.note!) ?? 0) + 0.72 * unit;
        path.toggleAttribute("data-far", from !== undefined && Math.abs(from - to) > 12 * unit);
        path.setAttribute("d", from === undefined ? "" : `M${0.7 * unit} ${from}h${0.35 * unit}L${gap - 0.95 * unit} ${to}h${0.35 * unit}`);
      }
    };
    place();
    const watch = new ResizeObserver(place);
    watch.observe(text);
    for (const el of beside) watch.observe(el);
    void document.fonts.ready.then(place);
    return () => { watch.disconnect(); text.style.minHeight = ""; };
  }, [on]);
}
