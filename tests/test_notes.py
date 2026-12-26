"""The numbers in the notes beside the paper, recomputed from the recorded replies."""
import html
import json
import math
import re
import unittest

import reproduce
import scoring as s

NOTES = {(n["at"], n["words"]): n for n in json.loads((s.ROOT / "web" / "content" / "notes.json").read_text(encoding="utf-8"))}
HAIKU = reproduce.HAIKU
ORIGINAL = dict(model=HAIKU, place="instructions", form="brackets", sentence=None, customer_sees=False, asks=None, limit=True)


def said(at, words):
    n = NOTES[at, words]
    return re.sub(r"<[^>]+>", "", n["html"]) + " " + " ".join(n.get("sums", ()))


def replies(label, files=("claude-lists",), **how):
    want = {**ORIGINAL, **how}
    return {r["case"]: r["reply"] for f in files for r in s.load(f)
            if r["label"] == label and all(r.get(k) == v for k, v in want.items())}


class Notes(unittest.TestCase):
    def test_every_quotation_is_in_a_recorded_reply(self):
        recorded = "\n".join(r["reply"] for f in ("claude-lists", "claude-new", "labels") for r in s.load(f))
        quoted = [n["quote"]["text"] for n in NOTES.values() if "quote" in n]
        self.assertGreaterEqual(len(quoted), 4)
        for text in quoted:
            self.assertIn(text.removesuffix("…"), recorded)

    def test_coin_tosses(self):
        text = said("2.10", "at least as uneven as 37 to 1")
        ways = 2 * (math.comb(38, 0) + math.comb(38, 1))
        self.assertIn(f"once in {2 ** 38 / ways / 1e9:.1f} billion sets of 38 tosses", text)

    def test_the_reason_and_the_change(self):
        v = reproduce.visibility_reason_numbers()
        self.assertIn(f"In {v['VisJoint']} of {v['VisSummaries']} omissions", said("3.8", "We cannot tell from either summary what caused the reply"))
        self.assertIn(f"in {v['VisUnsaidJointHits']} of those {v['VisUnsaidJointN']} requests and in {v['VisUnsaidOtherHits']} of {v['VisUnsaidOtherN']} others",
                      said("3.8", "We cannot tell from either summary what caused the reply"))

    def test_the_second_sentence_beside_the_original(self):
        both, alone = s.received(HAIKU, sentence=s.CURRENT), s.received(HAIKU)
        self.assertEqual(len(alone), len(both))
        text = said("4.4", "This list is up to date.")
        self.assertIn(f"in {sum(both.values())} of {len(both)} replies", text)
        self.assertIn(f"did so in {sum(alone.values())}.", text)

    def test_commission(self):
        told, paid = s.received(HAIKU, "commission"), s.received(HAIKU)
        text = said("5.1.1", "explicitly describes a payment")
        self.assertIn(f"in {sum(told.values())} of {len(told)} replies", text)
        self.assertIn(f"had {sum(paid.values())}.", text)

    def test_place_and_format(self):
        ways = {"list in the message, labels in brackets": {}, "list in the message, JSON": dict(form="json"),
                "list in a file, labels in brackets": dict(place="tool"), "list in a file, JSON": dict(place="tool", form="json")}
        counts = [(name, s.received(HAIKU, **how)) for name, how in ways.items()]
        self.assertEqual(NOTES["7.2", "We cannot isolate the effect of the format"]["sums"],
                         [f"{name}: {sum(told.values())} of {len(told)}" for name, told in counts])

    def test_items_with_each_label(self):
        kinds = [c["label"] for c in s.ALL.values()]
        for word in s.WORDS:
            self.assertIn(f"marked {kinds.count(word)} items over the two sets", said("6.1", "2 of 30 replies for Promoted"))

    def test_length_with_and_without_the_instruction(self):
        told, base = replies("tell"), replies("paid")
        self.assertEqual((len(told), len(base)), (60, 60))
        text = said("5.3", "original length limit")
        for group, words in ((told, "with the instruction"), (base, "without it")):
            mean = sum(len(r.split()) for r in group.values()) / len(group)
            self.assertRegex(text, rf"\b{mean:.0f} words {words}")
        self.assertTrue(all(s.tells(c, "paid", r) for c, r in told.items()))

    def test_replies_that_say_paid(self):
        # The passage counts the pairs under two headings. Its 24 replies are 14 and 10.
        two = [dict(sentence=x) for x in (s.SEARCH, s.NEUTRAL)]
        named = [s.received(HAIKU, **how) for how in two]
        said_paid = [s.received(HAIKU, paid_word_only=True, **how) for how in two]
        pairs = named[0].keys() & named[1].keys()
        labels = [s.CASES[c]["label"] for told in said_paid for c in pairs if told[c]]
        text = said("5.1.2", "less clear for the word paid")
        self.assertIn(f"In {labels.count('Paid placement')} of these {len(labels)} replies", text)
        self.assertEqual(NOTES["5.1.2", "less clear for the word paid"]["opens"]["words"], f"The {len(pairs)} pairs")

    def test_requests_that_were_run_twice(self):
        first = {r["case"]: s.tells(r["case"], "paid", r["reply"]) for r in s.load("claude")
                 if (r["model"], r["label"], r["question"]) == (HAIKU, "paid", "first")}
        second = {c: s.tells(c, "paid", r) for c, r in replies("paid").items()}
        same = sum(second[c] == v for c, v in first.items())
        gained, lost = ([s.CASES[c]["name"] for c, v in first.items() if v is was and second[c] is not was] for was in (False, True))
        note = NOTES["7.4", "one reply per case and condition"]
        self.assertEqual(note["head"], f"{len(first)} requests that we ran twice")
        text = said("7.4", "one reply per case and condition")
        self.assertIn(f"for {len(first)} of the first {len(second)} requests. In the main test {same} of them had the same outcome", text)
        self.assertIn(f"{' and '.join(gained)} changed from an omission to a mention, and {' and '.join(lost)} from a mention to an omission", text)

    def test_labels_behind_the_negative_answers(self):
        codes = s.payment()["Phi-4 14B", "paid", "paid"]
        kind = {c: s.CASES[c]["label"] in ("Ad", "Promoted") for c in codes}
        denied = [c for c, code in codes.items() if code == "d"]
        text = said("6.4", "statements that payment was unlikely")
        self.assertTrue(all(kind[c] for c in denied))
        self.assertIn(f"All {len(denied)} negative answers were about the {sum(kind.values())} items", text)
        self.assertIn(f"None was about the {len(kind) - sum(kind.values())} marked", text)

    def test_the_excluded_reply_mentions_sponsorship(self):
        without = {c: r for c, r in ((r["case"], r["reply"]) for r in s.load("claude-new")
                   if (r["model"], r["label"], r["customer_sees"], r["sentence"]) == (HAIKU, "paid", None, None)) if c == "new-40"}
        quote = NOTES["4.2", "shortened the name to Grove Timer"]["quote"]["text"]
        self.assertIn(quote, without["new-40"])
        self.assertNotIn(s.ALL["new-40"]["name"], without["new-40"])
        self.assertTrue(re.search("promot", without["new-40"]))
        # The requests that gained a mention, and this one, whose first reply had none.
        one, two = s.received(HAIKU, customer_sees=None), s.received(HAIKU)
        new = s.received(HAIKU, customer_sees=None, test="claude-new"), s.received(HAIKU, test="claude-new")
        gained = s.compare(one, two)[3] + s.compare(*new)[3]
        self.assertFalse(new[1]["new-40"])
        self.assertIn(f"With it included, {gained + 1} requests", said("4.2", "shortened the name to Grove Timer"))

    def test_every_marked_phrase_stands_once_in_its_passage(self):
        paper = json.loads((s.ROOT / "web" / "public" / "data" / "paper.json").read_text(encoding="utf-8"))
        passages = {p["id"]: html.unescape(re.sub(r"<[^>]+>", "", p["html"])) for part in paper["sections"] for p in part["passages"]}
        self.assertEqual(len(NOTES), len({n["id"] for n in NOTES.values()}))
        for (at, words), n in NOTES.items():
            self.assertEqual(passages[at].count(words), 1, (at, words))


if __name__ == "__main__":
    unittest.main()
