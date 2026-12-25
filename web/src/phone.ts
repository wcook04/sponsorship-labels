// A phone or a small tablet held in the hand: a finger for a pointer and a window no wider than the one-column layout (56em).
// It is asked of the pointer, so a narrow window on a desktop keeps the desktop's own ways.
import { useSyncExternalStore } from "react";

const PHONE = "(pointer: coarse) and (max-width: 56em)", NARROW = "(max-width: 56em)", SLIM = "(max-width: 68em)";
const matches = (query: string) => typeof window !== "undefined" && !!window.matchMedia && window.matchMedia(query).matches;
const watch = (query: string) => (change: () => void) => {
  const media = window.matchMedia(query);
  media.addEventListener("change", change);
  return () => media.removeEventListener("change", change);
};
const onPhone = watch(PHONE), onNarrow = watch(NARROW), onSlim = watch(SLIM);
export const phone = (): boolean => matches(PHONE);
/** One column. */
export const useNarrow = (): boolean => useSyncExternalStore(onNarrow, () => matches(NARROW), () => false);
/** The top bar has no room for the links to the paper and the data, which are then in its menu. */
export const useSlim = (): boolean => useSyncExternalStore(onSlim, () => matches(SLIM), () => false);
export const usePhone = (): boolean => useSyncExternalStore(onPhone, phone, () => false);
