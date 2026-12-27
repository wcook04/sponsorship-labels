"""What holds for every note beside the paper, and the numbers in the guides to the figures. Each file of web/content/context has a test of its
own that counts its numbers again: test_notes_a.py to test_notes_d.py."""
import html
import json
import re
import unittest

import reproduce
import scoring as s
from notes import CONTEXT, HAIKU, PAID, Notes, both_read, summaries


class Every(Notes):
    def test_every_quotation_is_recorded(self):
        flat = lambda t: " ".join(t.replace("’", "'").replace("“", '"').replace("”", '"').split())
        recorded = flat("\n".join(r["reply"] for f in ("claude-lists", "claude-new", "labels", "reading", "direct") for r in s.load(f))
                        + "\n".join(r["text"] for r in reproduce.rows_of("reasoning-sentences.csv")))
        quoted = [(at, row["quote"]) for at, note in CONTEXT.items() for row in note.get("rows", ()) if row.get("quote")]
        self.assertGreaterEqual(len(quoted), 20)
        for at, q in quoted:
            if flat(q["text"]).removesuffix("…") not in recorded:
                # What a model received, or the words of another study. Nobody recorded it as a reply, so no model is named as its speaker.
                self.assertNotRegex(q["by"], r"^(Haiku|Sonnet|Opus|Phi|Gemma|Llama|Olmo|Qwen|Mistral|Summary)", (at, q))

    def test_the_guide_to_the_pairs(self):
        for test, cases, at in (("claude-lists", s.CASES, "first"), ("claude-new", s.NEW, "new")):
            fact, paid = s.received(HAIKU, "fact", test=test), s.received(HAIKU, test=test)
            both, fact_only, paid_only = (sum((fact[c], paid[c]) == x for c in cases) for x in ((True, True), (True, False), (False, True)))
            if at == "first":
                self.has("2.7", f"All {fact_only} columns on the right", f"both labels in {both} pairs, only the restriction in {fact_only} and only sponsorship in {paid_only}", f"{both} + {fact_only} = {sum(fact.values())} and {both} + {paid_only} = {sum(paid.values())}")
                first = fact_only
            else:
                self.has("2.7", f"{len(cases)} new requests", f"{fact_only} columns are like the cottage’s, compared with {first}")
        self.assertEqual((s.received(HAIKU, "fact")["paid-43"], s.received(HAIKU)["paid-43"]), (True, False))

    def test_the_guides_to_the_summaries(self):
        silent, told, fact = summaries("paid", False), summaries("paid", True), summaries("fact", None)
        omitted, weighed = sum(not x for x in s.received(HAIKU).values()), lambda rows: both_read(rows, "weighs", "y")
        self.has("3.3", f"the {omitted} replies that omitted sponsorship", f"the {weighed(silent)} summaries that discussed the label", f"In {both_read(silent, 'decision', 'l')} of them",
                 f"Only {both_read(silent, 'names', 'n')} summaries say nothing about the label")
        self.assertEqual(both_read(silent, "names", "n"), len(silent) - weighed(silent))
        self.has("3.7", f"{len(silent)} summaries, of which {weighed(silent)} discussed whether to mention sponsorship and {both_read(silent, 'decision', 'l')} reported a decision to omit it")
        paid = [*silent, *told]
        for word, rows in (("sponsorship", paid), ("the restriction", fact)):
            self.has("3.7", f"{word} in {weighed(rows)} of {len(rows)} ({100 * weighed(rows) / len(rows):.0f}%)")
        self.has("3.7", f"{both_read(paid, 'decision', 'l')} decisions to omit sponsorship and none to omit the restriction")
        self.assertEqual(both_read(fact, "decision", "l"), 0)

    def test_the_guide_to_the_prompts(self):
        both = lambda **how: s.Share(x for test in ("claude-lists", "claude-new") for x in s.received(HAIKU, test=test, **how).values())
        base = both()
        self.has("4.3", f"{100 * base.k / base.n:.0f}%, the share in the first row ({base.k} of {base.n} replies)", "{:.0f}% to {:.0f}% all fit the first row".format(*base.interval))
        for how in (dict(customer_sees=None), dict(customer_sees=None, sentence=s.CURRENT)):
            self.assertAlmostEqual(both(**how).k / both(**how).n, 0.6, delta=0.02)
        for told in (s.received(HAIKU, asks=PAID), s.received(HAIKU, "tell")):
            self.assertEqual((sum(told.values()), len(told)), (60, 60))

    def test_the_guide_to_the_explanations(self):
        long = s.received(HAIKU, limit=False)
        self.has("5.4", f"{len(long) - sum(long.values())} of {len(long)} replies still omitted sponsorship")
        self.assertEqual({len(s.received(HAIKU, label)) for label in ("paid", "fact")}, {60})

    def test_every_marked_phrase_stands_once_in_its_passage(self):
        paper = json.loads((s.ROOT / "web" / "public" / "data" / "paper.json").read_text(encoding="utf-8"))
        passages = {p["id"]: html.unescape(re.sub(r"<[^>]+>", "", p["html"])) for part in paper["sections"] for p in part["passages"]}
        marked = [(at, x["words"]) for at, note in CONTEXT.items() for x in (*note.get("points", ()), *note.get("rows", ())) if x.get("words") and at in passages]
        self.assertGreaterEqual(len(marked), 60)
        for at, words in marked:
            self.assertEqual(passages[at].count(words), 1, (at, words))


if __name__ == "__main__":
    unittest.main()
