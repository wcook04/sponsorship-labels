// The replies behind a count. In a wide window they fill the column of the figures and notes. In a narrow one they are a sheet over
// the lower part, and the count that opened them stays in sight above it.
import { useEffect, useLayoutEffect, useRef, type PointerEvent, type RefObject } from "react";
import { READ } from "../copy";
import { Replies } from "../evidence/Replies";
import { closeReplies } from "../place";

export function Open({ set, id, one, from, root }: { set: string; id?: string; one: boolean; from: RefObject<HTMLElement | null>; root: RefObject<HTMLElement | null> }) {
  const panel = useRef<HTMLElement>(null), scroller = useRef<HTMLDivElement>(null), y = useRef<number | undefined>(undefined), before = useRef<HTMLElement | null>(null);
  // The focus goes in, and back to the count.
  useLayoutEffect(() => {
    const active = document.activeElement, node = panel.current;
    if (active instanceof HTMLElement && active !== document.body && active !== node) before.current = active;
    panel.current?.focus({ preventScroll: true });
    // The count may be in the second column, which is only there again once the page is drawn without the replies.
    return () => { const to = before.current?.isConnected ? before.current : from.current; queueMicrotask(() => { if (!node?.isConnected) to?.focus({ preventScroll: true }); }); };
  }, []);
  useLayoutEffect(() => { scroller.current?.scrollTo({ top: 0 }); }, [set]);
  // In one column the count moves up into the part of the window that the sheet leaves free, and back when it closes.
  useLayoutEffect(() => {
    if (!one) return;
    const count = from.current, top = panel.current!.parentElement!.getBoundingClientRect().top, bar = document.querySelector(".topbar")!.getBoundingClientRect().height;
    if (!count || !root.current) return;
    const box = count.getBoundingClientRect();
    if (box.top > bar + 8 && box.bottom < top - 16) return;
    // Replies opened by an address leave the page at their count.
    if ((window.history.state as { opened?: boolean } | null)?.opened) y.current ??= window.scrollY;
    window.scrollTo({ top: window.scrollY + box.top - (bar + (top - bar) / 2) + box.height / 2, behavior: "instant" });
  }, [set, one]);
  useLayoutEffect(() => () => { if (y.current !== undefined) window.scrollTo({ top: y.current, behavior: "instant" }); }, []);
  useEffect(() => {
    const key = (e: KeyboardEvent) => { if (e.key === "Escape" && !e.defaultPrevented) { e.preventDefault(); closeReplies(); } };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);

  // The sheet follows the finger down, and closes when it has gone far or fast enough.
  const drag = useRef<{ y: number; t: number } | null>(null);
  const move = (e: PointerEvent) => { if (drag.current) panel.current!.style.translate = `0 ${Math.max(0, e.clientY - drag.current.y)}px`; };
  const end = (e: PointerEvent) => {
    const d = drag.current; drag.current = null;
    if (!d) return;
    const far = e.clientY - d.y, fast = far / Math.max(1, e.timeStamp - d.t);
    if (e.type === "pointerup" && (far > 110 || (far > 24 && fast > 0.5))) return closeReplies();
    panel.current!.style.translate = "";
  };
  return (
    <div className="op-frame">
      <section ref={panel} className="op" role="dialog" aria-label={READ.replies} tabIndex={-1}>
        <div className="op__top" onPointerDown={one ? (e) => { if ((e.target as HTMLElement).closest("button")) return; e.currentTarget.setPointerCapture(e.pointerId); drag.current = { y: e.clientY, t: e.timeStamp }; } : undefined} onPointerMove={move} onPointerUp={end} onPointerCancel={end}>
          {one && <span className="op__grip" aria-hidden="true" />}
          <button type="button" className="control op__close" onClick={closeReplies}>{READ.close}</button>
        </div>
        <div ref={scroller} className="op__in"><Replies set={set} id={id} /></div>
      </section>
    </div>
  );
}
