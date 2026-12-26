// Puts the marks into the html of a passage: the words that a note is about, and the colour of each count.
import { toneOf } from "../evidence/sets";
import type { Note } from "../types";

const ENTITY: Record<string, string> = { "&amp;": "&", "&lt;": "<", "&gt;": ">", "&quot;": '"', "&#39;": "'", "&#x27;": "'", "&nbsp;": "\u00a0" };
/** Characters that readers and writers of notes do not tell apart. */
const plain = (c: string) => (/\s/.test(c) ? " " : c);
interface Piece { from: number; to: number; char: string }

/** Every character that the reader sees, with its place in the html. Spaces in a row count once. */
function characters(html: string): Piece[] {
  const out: Piece[] = [];
  for (const m of html.matchAll(/<[^>]*>|&[#\w]+;|[^<&]|&/gu)) {
    if (m[0].startsWith("<") && m[0].length > 1) continue;
    const char = plain(ENTITY[m[0]] ?? m[0]), last = out.at(-1);
    if (char === " " && last?.char === " ") { last.to = m.index + m[0].length; continue; }
    if (char === "\u2060") continue;
    out.push({ from: m.index, to: m.index + m[0].length, char });
  }
  return out;
}

/** Where the words stand in the html: a run for each stretch without a tag in it. */
export function runs(html: string, words: string): [from: number, to: number][] {
  const all = characters(html), wanted = [...words.replace(/\s+/g, " ").trim()], text = all.map((p) => p.char);
  let at = -1;
  for (let i = 0; i + wanted.length <= text.length && at < 0; i++) if (wanted.every((c, k) => text[i + k] === c)) at = i;
  if (at < 0) return [];
  const out: [number, number][] = [];
  for (const { from, to } of all.slice(at, at + wanted.length)) {
    const last = out.at(-1);
    if (last && !html.slice(last[1], from).includes("<")) last[1] = to; else out.push([from, to]);
  }
  return out;
}

/** `press`: the marked words open their note, where the notes do not stand beside the text. */
export function marked(html: string, notes: Note[], press: boolean): string {
  // A run inside a link keeps the link, so the button is the first run outside one.
  const inLink = (at: number) => html.lastIndexOf("<a ", at) > html.lastIndexOf("</a>", at);
  const all = notes.flatMap((n) => { const found = runs(html, n.words), button = found.findIndex(([from]) => !inLink(from)); return found.map(([from, to], i) => ({ n, from, to, first: i === button })); }).sort((a, b) => b.from - a.from);
  let out = html, end = Infinity;
  for (const { n, from, to, first } of all) {
    if (to > end) continue;
    end = from;
    const button = press && first ? ` role="button" tabindex="0" aria-expanded="false"` : "";
    out = `${out.slice(0, from)}<span class="rd-words" data-note="${n.id}"${button}>${out.slice(from, to)}</span>${out.slice(to)}`;
  }
  return coloured(out);
}
/** A count of one or two characters is marked, because it needs more room for the finger. */
export const coloured = (html: string): string => html.replace(/<a class="count" data-set="([^"]+)"([^>]*>)(?=(\d{1,2}<)?)/g, (_, key: string, rest: string, short?: string) => `<a class="count" data-set="${key}" data-tone="${toneOf(key)}"${short ? " data-short" : ""}${rest}`);
