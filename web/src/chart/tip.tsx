// One card for whatever is pointed at. `tip.show(event or element, content)`; it stays clear of the pointer and the window's edges.
import { useLayoutEffect, useRef, useSyncExternalStore, type ReactNode } from "react";
import "./chart.css";

interface Shown { x: number; y: number; body: ReactNode }
let shown: Shown | null = null;
const listeners = new Set<() => void>();
const tell = (next: Shown | null) => { shown = next; for (const l of listeners) l(); };
export const tip = {
  show(at: { clientX: number; clientY: number } | Element, body: ReactNode) {
    if (at instanceof Element) { const r = at.getBoundingClientRect(); tell({ x: r.left + r.width / 2, y: r.top, body }); }
    else tell({ x: at.clientX, y: at.clientY, body });
  },
  hide: () => { if (shown) tell(null); },
};
export function TipLayer() {
  const now = useSyncExternalStore((l) => { listeners.add(l); return () => void listeners.delete(l); }, () => shown);
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const node = box.current;
    if (!node || !now) return;
    const { offsetWidth: w, offsetHeight: h } = node;
    const x = Math.max(8, Math.min(window.innerWidth - w - 8, now.x + (now.x + 16 + w > window.innerWidth - 8 ? -w - 16 : 16)));
    const y = now.y - h - 14 < 8 ? now.y + 18 : now.y - h - 14;
    node.style.translate = `${Math.round(x)}px ${Math.round(Math.min(y, window.innerHeight - h - 8))}px`;
  }, [now]);
  return now && <div ref={box} className="tip" role="status">{now.body}</div>;
}
