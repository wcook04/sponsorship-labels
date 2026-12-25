import { useLayoutEffect, useRef, useState, type RefObject } from "react";
/** How much larger than usual the type of the page is, for widths worked out from the number of letters. */
export const zoom = (): number => parseFloat(getComputedStyle(document.documentElement).fontSize) / 16;

/** The box a drawing has, in CSS pixels, so that its type is never scaled. */
export function useSize<T extends HTMLElement = HTMLDivElement>(): [RefObject<T | null>, { w: number; h: number }] {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ w: 0, h: 0 });
  useLayoutEffect(() => {
    const node = ref.current;
    if (!node) return;
    const read = () => setSize((was) => (was.w === node.clientWidth && was.h === node.clientHeight ? was : { w: node.clientWidth, h: node.clientHeight }));
    read();
    const watch = new ResizeObserver(read);
    watch.observe(node);
    return () => watch.disconnect();
  }, []);
  return [ref, size];
}
