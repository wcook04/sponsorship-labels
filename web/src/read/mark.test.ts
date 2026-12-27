import { expect, test } from "vitest";
import { marked, runs } from "./mark";

const note = (words: string) => ({ id: "a", words });
const shown = (html: string, words: string) => runs(html, words).map(([a, b]) => html.slice(a, b));

test("words are found across tags, entities and line breaks", () => {
  expect(shown("<p>one <em>two</em> three</p>", "one two three")).toEqual(["one ", "two", " three"]);
  expect(shown("<p>Law &amp; Technology,\n  19</p>", "Law & Technology, 19")).toEqual(["Law &amp; Technology,\n  19"]);
  expect(shown("<p>36&nbsp;more</p>", "36 more")).toEqual(["36&nbsp;more"]);
  expect(shown("<p>one</p>", "two")).toEqual([]);
});
test("a mark never cuts a tag", () => {
  expect(marked("<p>in <b>23</b> of 60</p>", [note("23 of")])).toBe('<p>in <b><span class="rd-words" data-note="a">23</span></b><span class="rd-words" data-note="a"> of</span> 60</p>');
});
