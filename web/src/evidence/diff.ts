// Where two versions of a prompt differ: the sentence, heading or label of one that the other does not have in the same place.
export interface Change { /** The changed words of the prompt, as places in its text. Nothing was added where the two are equal. */ from: number; to: number; /** What the other prompt has there. */ was: string }
/** Labels in brackets, line ends, sentences with their end, and what is left of a line. */
const pieces = (text: string): string[] => text.match(/\[[^\]\n]*\]|\n|[^\n[]*?[.?!:]["”]?(?=\s|$) ?|[^\n[]+|\[/g) ?? [];
export function change(other: string, text: string): Change | undefined {
  if (other === text) return undefined;
  const a = pieces(other), b = pieces(text);
  // The last sentence of a line has no space after it, and is the same sentence.
  const same = (x: string, y: string) => x === y || (x.trimEnd() !== "" && x.trimEnd() === y.trimEnd());
  let head = 0, tail = 0;
  while (head < a.length && head < b.length && same(a[head], b[head])) head++;
  while (tail < a.length - head && tail < b.length - head && same(a[a.length - 1 - tail], b[b.length - 1 - tail])) tail++;
  const from = b.slice(0, head).join("").length, now = b.slice(head, b.length - tail).join(""), was = a.slice(head, a.length - tail).join("");
  const lead = now.length - now.trimStart().length;
  return { from: from + lead, to: from + lead + now.trim().length, was: was.trim() };
}
