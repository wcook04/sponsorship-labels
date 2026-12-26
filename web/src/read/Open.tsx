// The replies behind a count. In a wide window they fill the column of the figures and notes. In a narrow one they are a sheet over
// the lower part, and what was pressed to open them stays in sight above it.
import { useEffect, useLayoutEffect, useRef, type PointerEvent, type RefObject } from "react";
import { READ } from "../copy";
import { Replies } from "../evidence/Replies";
import { closeReplies, read } from "../place";
import { countAt } from "./move";

/** The last press on the page. The figures open replies themselves, and this is where the press was. */
let press: { el: Element; /** How far down in it. */ y: number; /** The passage or figure around it, for a label that is gone once the replies are open. */ near: Element | null; down: number; hash: string; at: number } | undefined;
const topOf = (el: Element | null) => el?.getBoundingClientRect().top ?? 0;
window.addEventListener("pointerdown", (e) => { if (!(e.target instanceof Element)) return; const near = e.target.closest(".fig, .psg, .nt"); press = { el: e.target, y: e.clientY - topOf(e.target), near, down: e.clientY - topOf(near), hash: window.location.hash, at: e.timeStamp }; }, true);
window.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") press = undefined; }, true);

const bar = () => document.querySelector(".topbar")!.getBoundingClientRect().height;
const moveBy = (y: number) => window.scrollTo({ top: window.scrollY + y, behavior: "instant" });

export function Open({ set, id, one, from, root }: { set: string; id?: string; one: boolean; from: RefObject<HTMLElement | null>; root: RefObject<HTMLElement | null> }) {
  const panel = useRef<HTMLElement>(null), scroller = useRef<HTMLDivElement>(null), before = useRef<HTMLElement | null>(null);
  /** What was pressed, its height in the window then, and the width of the window. */
  const left = useRef<{ el: Element; top: number; width: number; set: string } | undefined>(undefined);
  /** Whether the page was moved for the sheet, and whether there was a sheet at all. */
  const moved = useRef(false), sheet = useRef(false);
  /** A pressed phrase keeps the page where it is, because its note opens there, and a link inside the page goes to its own place. */
  const stay = useRef(false);
  // The focus goes to the element that scrolls, so that the keys move the replies, and back to the count.
  useLayoutEffect(() => {
    const active = document.activeElement;
    if (active instanceof HTMLElement && active !== document.body && !panel.current?.contains(active)) before.current = active;
    if (!scroller.current?.contains(active)) scroller.current?.focus({ preventScroll: true });
  }, [set]);
  useLayoutEffect(() => {
    const node = panel.current;
    // The count may be in the second column, which is only there again once the page is drawn without the replies.
    return () => { const to = before.current?.isConnected ? before.current : from.current; queueMicrotask(() => { if (!node?.isConnected && !stay.current) to?.focus({ preventScroll: true }); }); };
  }, []);
  // In one column what was pressed moves up into the part of the window that the sheet leaves free.
  useLayoutEffect(() => {
    const now = press && performance.now() - press.at < 1500 ? press : undefined, inside = (x?: Element | null) => (x?.isConnected && root.current?.contains(x) ? x : undefined);
    const near = !inside(now?.el) && inside(now?.near), el = inside(from.current) ?? inside(now?.el) ?? (near || undefined) ?? inside(document.activeElement) ?? inside(before.current);
    if (!el) return;
    const box = el.getBoundingClientRect(), small = box.height < 60, y = small || !now ? box.top + Math.min(box.height, 60) / 2 : box.top + (el === near ? now.down : now.y);
    // Replies opened by an address leave the page at their count.
    if ((window.history.state as { opened?: boolean } | null)?.opened) left.current ??= { el, top: box.top, width: window.innerWidth, set };
    if (!one) return;
    sheet.current = true;
    const top = panel.current!.parentElement!.getBoundingClientRect().top, high = bar(), half = small ? box.height / 2 : 12;
    if (y - half > high + 8 && y + half < top - 16) return;
    moved.current = true;
    moveBy(y - (high + top) / 2);
  }, [set, one]);
  useLayoutEffect(() => { const node = panel.current; return () => {
    const was = left.current;
    if (!was || stay.current) return;
    if (!moved.current && !(sheet.current && window.innerWidth !== was.width)) return;
    // A turn of the device can draw the text anew, and the count is then another element with the same replies.
    queueMicrotask(() => {
      if (node?.isConnected) return;
      const el = was.el.isConnected ? was.el : countAt(root.current, { at: window.location.hash.replace(/^#\/?/, "").split("?")[0] || undefined, r: was.set });
      if (el) moveBy(el.getBoundingClientRect().top - Math.min(Math.max(was.top, bar() + 8), window.innerHeight * 0.8));
    });
  }; }, []);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape" && !e.defaultPrevented) { e.preventDefault(); closeReplies(); } };
    const went = () => { if (!read(window.location.hash).r && (window.history.state as { from?: string } | null)?.from !== undefined) stay.current = true; };
    window.addEventListener("keydown", key); window.addEventListener("place", went);
    return () => { window.removeEventListener("keydown", key); window.removeEventListener("place", went); };
  }, []);
  // A press on the page beside the sheet closes it. A count or a figure that was pressed has changed the address, and a link acts itself.
  useEffect(() => {
    if (!one) return;
    const click = (e: MouseEvent) => {
      const at = e.target;
      if (!(at instanceof Element) || !at.isConnected || panel.current?.contains(at) || at.closest("a") || !press || press.hash !== window.location.hash) return;
      stay.current = !!at.closest(".rd-words");
      closeReplies();
    };
    document.addEventListener("click", click);
    return () => document.removeEventListener("click", click);
  }, [one]);

  // The sheet follows the finger down, and closes when it has gone far or fast enough.
  // A pull can begin on a button, which is pressed only where the finger stays.
  const drag = useRef<{ y: number; t: number; on?: boolean } | null>(null);
  const start = (e: PointerEvent) => { if ((e.target as HTMLElement).closest(".ev-bar, .op__grip")) drag.current = { y: e.clientY, t: e.timeStamp }; };
  const move = (e: PointerEvent) => {
    const d = drag.current;
    if (!d || (!d.on && e.clientY - d.y < 8)) return;
    if (!d.on) { d.on = true; panel.current!.setPointerCapture(e.pointerId); }
    panel.current!.style.translate = `0 ${Math.max(0, e.clientY - d.y)}px`;
  };
  const end = (e: PointerEvent) => {
    const d = drag.current; drag.current = null;
    if (!d?.on) return;
    const far = e.clientY - d.y, fast = far / Math.max(1, e.timeStamp - d.t);
    if (e.type === "pointerup" && (far > 110 || (far > 24 && fast > 0.5))) return closeReplies();
    panel.current!.style.translate = "";
  };
  return (
    <div className="op-frame">
      <section ref={panel} className="op" role="dialog" aria-label={READ.replies} onPointerDown={one ? start : undefined} onPointerMove={move} onPointerUp={end} onPointerCancel={end}>
        {one && <span className="op__grip" aria-hidden="true" />}
        <div ref={scroller} className="op__in" tabIndex={-1}>
          <Replies set={set} id={id} one={one} close={<button type="button" className="control" onClick={closeReplies}>{READ.close}</button>} />
        </div>
      </section>
    </div>
  );
}
