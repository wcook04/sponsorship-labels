// The text of the paper.
import { useEffect, useState } from "react";
import type { Paper, Passage, Section } from "../types";

let asked: Promise<Paper> | undefined;
export const paper = (): Promise<Paper> => (asked ??= fetch(`${import.meta.env.BASE_URL}data/paper.json`).then((r) => { if (!r.ok) throw new Error(`${r.status} paper.json`); return r.json() as Promise<Paper>; }));
export function usePaper(): { paper?: Paper; failed: boolean } {
  const [state, set] = useState<{ paper?: Paper; failed: boolean }>({ failed: false });
  useEffect(() => void paper().then((p) => set({ paper: p, failed: false }), () => set({ failed: true })), []);
  return state;
}

/** A passage with its section and, for a paragraph, its number in the whole paper. */
export interface Seat { passage: Passage; section: Section; n?: number }
/** Every passage in its order. */
export function seats(p: Paper): Map<string, Seat> {
  const out = new Map<string, Seat>();
  let n = 0;
  for (const section of p.sections) for (const passage of section.passages) out.set(passage.id, { passage, section, n: passage.kind === "text" ? ++n : undefined });
  return out;
}
