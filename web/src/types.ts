// What the parts of the page give each other.

/** The paper as tools/paper.py writes it from the TeX: public/data/paper.json. */
export interface Paper { title: string[]; author: string; date: string; sections: Section[] }
export interface Section { /** "abstract", "1" to "7", "5.1", "methods" or "ref" */ id: string; number?: string; title: string; level: 2 | 3; passages: Passage[] }
/**
 * One paragraph, figure, table or reference. `id` is the section and the place in it, such as "2.3".
 * In `html` a count that recorded replies stand behind is `<a class="count" data-set="paid" href="#/2.1?r=paid">23 of 60</a>`,
 * a reference to a figure `<a class="ref" data-figure="2" href="#/2.8">Figure 2</a>` and a work `<a class="ref" href="#/ref.2">2</a>`.
 */
export interface Passage { id: string; kind: "text" | "figure" | "table" | "ref"; html: string; /** The number of a figure or a table. */ n?: string; /** The page of the PDF. */ page: number }

/** A note beside the text: content/notes.json. */
export interface Note {
  id: string;
  /** The passage that it stands beside. */
  at: string;
  /** The words of the passage that it is about, exactly as they stand there. */
  words: string;
  head: string;
  /** One to three short sentences. `<em>`, `<b>` and links are allowed. */
  html: string;
  /** Lines of a calculation, set one under the other. */
  sums?: string[];
  /** Something recorded: what a reply says, in its own words. */
  quote?: { text: string; by: string };
  /** A set of replies, and one case in it, that the note opens. */
  opens?: { set: string; id?: string; words: string };
  source?: { words: string; to: string };
  /** A drawing from src/figures, by its name in DRAWINGS. */
  drawing?: string;
}

/** What is open: the passage in the address, and a set of replies with the case shown. */
export interface Place { at?: string; r?: string; id?: string }
