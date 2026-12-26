// The text of the paper and the notes beside it.
import { useEffect, useState } from "react";
import notes from "../../content/notes.json";
import type { Note, Paper, Passage, Section } from "../types";

export const NOTES = notes as Note[];
let asked: Promise<Paper> | undefined;
export const paper = (): Promise<Paper> => (asked ??= fetch(`${import.meta.env.BASE_URL}data/paper.json`).then((r) => { if (!r.ok) throw new Error(`${r.status} paper.json`); return r.json() as Promise<Paper>; }));
export function usePaper(): { paper?: Paper; failed: boolean } {
  const [state, set] = useState<{ paper?: Paper; failed: boolean }>({ failed: false });
  useEffect(() => void paper().then((p) => set({ paper: p, failed: false }), () => set({ failed: true })), []);
  return state;
}

/** A figure stands beside the start of its section, and the first one beside the title. */
export function figureAt(p: Paper): Map<string, Passage> {
  const out = new Map<string, Passage>();
  let main: Section | undefined;
  for (const s of p.sections) {
    if (s.level === 2) main = s;
    for (const x of s.passages) if (x.kind === "figure") out.set(x.n === "1" ? "title" : main!.id, x);
  }
  return out;
}
