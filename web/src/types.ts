// What the parts of the page give each other.
import type { TopicId } from "./read/topics";

/** The paper as tools/paper.py writes it from the TeX: public/data/paper.json. */
export interface Paper { title: string[]; author: string; date: string; sections: Section[] }
export interface Section { /** "abstract", "1" to "7", "5.1", "methods" or "ref" */ id: string; number?: string; title: string; level: 2 | 3; passages: Passage[] }
/**
 * One paragraph, figure, table or reference. `id` is the section and the place in it, such as "2.3".
 * In `html` a count that recorded replies stand behind is `<a class="count" data-set="paid" href="#/2.1?r=paid">23 of 60</a>`,
 * a reference to a figure `<a class="ref" data-figure="2" href="#/2.8">Figure 2</a>` and a work `<a class="ref" href="#/ref.2">2</a>`.
 */
export interface Passage { id: string; kind: "text" | "figure" | "table" | "ref"; html: string; /** The number of a figure or a table. */ n?: string; /** The page of the PDF. */ page: number }

/** What the pane has to say about one passage: content/context/*.json, by the id of the passage. */
export interface Context {
  topic: TopicId;
  /** How to read a figure or a table, in the order in which the eye needs it. */
  guide?: Step[];
  /** Up to three sentences, each with a bold opening. */
  points: Point[];
  /** Up to three questions with short answers, closed at first. */
  rows?: Row[];
  /** The set of replies shown for a passage, where that is not the first one that its text counts. */
  replies?: string;
}
export interface Point {
  lead: string; text: string;
  /** Words of the passage, exactly as they stand there. They are lit while the point is pointed at. */
  words?: string;
  source?: Source;
  /** A set of recorded replies, and one case in it, that shows it. */
  opens?: { set: string; id?: string };
}
/** One step in reading a figure. The marks that it is about stay clear while it is pointed at, and the others are faint. */
export interface Step { lead: string; text: string; /** The names of the marks (`data-part`), or rows and cells of a table (`row1`, `row1.2`). */ show: string }
export interface Row {
  q: string; html?: string;
  /** Lines of a calculation, set one under the other. */
  sums?: string[];
  /** Something recorded, word for word. */
  quote?: { text: string; by: string };
  /** A drawing from src/figures, by its name in DRAWINGS. */
  drawing?: string;
  opens?: { set: string; id?: string; words: string };
  source?: Source;
}
export interface Source { title: string; who: string; where?: string; to: string; /** What it is cited for here. */ for: string }
/** A work that the paper cites: content/works.json, by the id of its passage in the references. */
export interface Work { title: string; who: string; where: string; to: string; for: string }

export type Tab = "context" | "replies" | "sources";
/** The passage that is held, the tab, the set of replies with the case shown, and the source pointed at. */
export interface Place { at?: string; t?: "replies" | "sources"; r?: string; id?: string; s?: string }
