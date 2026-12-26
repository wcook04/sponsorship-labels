// Measures the text and gives the figures and notes their heights in the second column (column.ts), and draws the thin line that
// joins a note to the line of its words. Table 2, the methods and the references are as wide as both columns, so what stands beside
// the text before one of them ends above it. Where that has no room for all of it, the wide part begins lower.
import { useLayoutEffect, type RefObject } from "react";
import { arrange, type Item } from "./column";

/** The line on which the first letters of this element stand. */
function baseline(el: Element): number {
  const text = document.createTreeWalker(el, NodeFilter.SHOW_TEXT).nextNode(), mark = document.createElement("span");
  if (!text) return 0;
  mark.style.cssText = "display:inline-block;width:0;height:0";
  text.parentNode!.insertBefore(mark, text);
  const y = mark.getBoundingClientRect().bottom;
  mark.remove();
  return y;
}

/** `asleep`: the replies cover the column, and the wide parts are narrow. */
export function useColumn(root: RefObject<HTMLElement | null>, on: boolean, asleep: RefObject<boolean>): void {
  useLayoutEffect(() => {
    const text = root.current?.querySelector<HTMLElement>(".rd-text");
    if (!on || !text) return;
    const beside = [...text.querySelectorAll<HTMLElement>(".rd-fig, .nt")], figureOf = new Map<string, HTMLElement[]>(), mayBeWide = [...text.querySelectorAll<HTMLElement>(".psg--wide, .sec--methods")];
    const box = (n: string) => text.querySelector<HTMLElement>(`.rd-fig:has(> [data-n="${n}"])`)!;
    // A note about a caption stands directly under its figure, and the two are placed as one.
    const caption = (el: HTMLElement) => el.matches(".nt") ? text.querySelector(`.fig .rd-words[data-note="${CSS.escape(el.dataset.note!)}"]`)?.closest<HTMLElement>(".fig")!.dataset.n : undefined;
    for (const el of beside) { const n = caption(el); if (n) figureOf.set(n, [...(figureOf.get(n) ?? []), el]); }
    const own = new Set([...figureOf.values()].flat()), sections = [...text.querySelectorAll<HTMLElement>(".sec")];
    const place = () => {
      if (asleep.current) return;
      const unit = parseFloat(getComputedStyle(document.documentElement).fontSize), origin = text.getBoundingClientRect().top, y = (el: Element) => el.getBoundingClientRect().top - origin;
      const lines = new Map<string, number>(), at = new Map<string, number>(), under = 0.9 * unit, gap = 1.35 * unit;
      /** The first line of a note's words. */
      const line = (id: string, el: Element) => {
        const words = text.querySelector(`.rd-words[data-note="${CSS.escape(id)}"]`)?.getClientRects()[0];
        if (words) lines.set(id, words.top - origin + words.height / 2);
        // A note whose words are not found stands beside the passage after it.
        return lines.get(id) ?? y(el.parentElement!.querySelector(`.nt[data-note="${CSS.escape(id)}"] ~ .psg`) ?? el.parentElement!) + 0.9 * unit;
      };
      const figure = (el: HTMLElement): Item => {
        const n = el.querySelector<HTMLElement>(".fig")!.dataset.n!, sec = el.closest<HTMLElement>(".sec"), height = el.offsetHeight + (figureOf.get(n) ?? []).reduce((sum, x) => sum + x.offsetHeight + under, 0);
        // The title of Figure 1 stands on the line of the paper's title.
        if (!sec) return { id: `f${n}`, want: y(el) + baseline(text.querySelector("h1")!) - baseline(el), height, fixed: true };
        // A figure belongs to its section and the parts of it, beside the passage that names it or else the one that it stands before.
        let last = sec;
        for (const s of sections.slice(sections.indexOf(sec) + 1)) { if (s.querySelector(":scope > h2")) break; last = s; }
        const from = y(sec.querySelector(":scope > h2")!) - 0.1 * unit, until = Math.max(from, y(last) + last.offsetHeight - Math.min(height * 0.6, 14 * unit));
        const named = sec.querySelector(`.psg [data-figure="${n}"]`)?.closest(".psg") ?? sec.querySelector(`[data-before="${n}"]`);
        return { id: `f${n}`, want: named ? Math.min(until, Math.max(from, y(named) + 0.3 * unit)) : from, height, within: [from, until] };
      };
      const wide = mayBeWide.filter((el) => el.offsetWidth > text.offsetWidth + 1);
      for (const el of mayBeWide) if (!wide.includes(el)) el.style.removeProperty("--push");
      // One stretch of the column after another, each ending at the next wide part.
      let top = 0;
      for (const end of [...wide, undefined]) {
        const pushed = end ? parseFloat(end.style.getPropertyValue("--push")) || 0 : 0, bottom = end ? y(end) - pushed - 0.6 * unit : Infinity;
        const mine = beside.filter((el) => !own.has(el) && (!end || el.compareDocumentPosition(end) & Node.DOCUMENT_POSITION_FOLLOWING) && !at.has(el.dataset.note ?? `f${el.querySelector<HTMLElement>(".fig")!.dataset.n}`));
        const figures = mine.filter((el) => el.matches(".rd-fig")).map(figure);
        const notes = mine.filter((el) => el.matches(".nt")).map((el): Item => ({ id: el.dataset.note!, want: line(el.dataset.note!, el) - 0.72 * unit, height: el.offsetHeight }));
        const heights = arrange(notes, figures, gap, unit, top, bottom);
        let foot = 0;
        for (const x of [...notes, ...figures]) { at.set(x.id, heights.get(x.id)!); foot = Math.max(foot, heights.get(x.id)! + x.height); }
        if (!end) continue;
        const push = Math.max(0, Math.ceil(foot - bottom));
        if (push !== pushed) end.style.setProperty("--push", `${push}px`);
        top = y(end) + end.offsetHeight + gap;
      }
      for (const [n, notes] of figureOf) {
        let down = at.get(`f${n}`)! + box(n).offsetHeight;
        for (const el of notes) { down += under; at.set(el.dataset.note!, down); down += el.offsetHeight; }
      }
      for (const el of beside) el.style.top = `${at.get(el.dataset.note ?? `f${el.querySelector<HTMLElement>(".fig")!.dataset.n}`)!}px`;
      const gutter = text.querySelector(".rd-ties")!.clientWidth;
      for (const path of text.querySelectorAll<SVGPathElement>(".rd-ties path")) {
        const from = lines.get(path.dataset.note!), to = (at.get(path.dataset.note!) ?? 0) + 0.72 * unit, off = from === undefined ? 0 : Math.abs(from - to);
        // A note level with its words needs no line, and a very long line says nothing until it is pointed at.
        path.toggleAttribute("data-quiet", off <= 24 || off > 14 * unit);
        path.setAttribute("d", from === undefined ? "" : `M${0.7 * unit} ${from}h${0.35 * unit}L${gutter - 0.95 * unit} ${to}h${0.35 * unit}`);
      }
    };
    place();
    const watch = new ResizeObserver(place);
    watch.observe(text);
    for (const el of beside) watch.observe(el);
    void document.fonts.ready.then(place);
    return () => { watch.disconnect(); for (const el of mayBeWide) el.style.removeProperty("--push"); };
  }, [on]);
}
