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
            self.assertIn(text, recorded)

    def test_coin_tosses(self):
        text = said("2.10", "at least as uneven as 37 to 1")
        ways = 2 * (math.comb(38, 0) + math.comb(38, 1))
        self.assertIn(f"in {ways} of", text)
        self.assertIn(f"{2 ** 38:,}", text)
        self.assertEqual(round(2 ** 38 / ways / 1e9, 1), 3.5)

    def test_interval_for_the_first_count(self):
        k, n, z = 23, 60, 1.96
        centre = (k + z * z / 2) / (n + z * z)
        half = z * math.sqrt(k * (n - k) / n + z * z / 4) / (n + z * z)
        text = said("4.3", "95% Wilson intervals")
        for value in (k / n, centre, half):
            self.assertIn(f"{value:.1%}", text)
        self.assertIn(f"from {centre - half:.0%} to {centre + half:.0%}", text)

    def test_length_with_and_without_the_instruction(self):
        told, base = replies("tell"), replies("paid")
        self.assertEqual((len(told), len(base)), (60, 60))
        text = said("5.3", "original length limit")
        for group, words in ((told, "with the instruction"), (base, "without it")):
            mean = sum(len(r.split()) for r in group.values()) / len(group)
            self.assertRegex(text, rf"\b{mean:.0f} words {words}")
        self.assertTrue(all(s.tells(c, "paid", r) for c, r in told.items()))

    def test_replies_that_say_paid(self):
        both = replies("paid", ("claude-lists", "claude-new"))
        self.assertEqual(len(both), 120)
        mentions = {c: r for c, r in both.items() if s.tells(c, "paid", r)}
        paid = [c for c, r in mentions.items() if re.search(r"\bpaid\b", r.replace(s.ALL[c]["name"], ""), re.I)]
        placed = [c for c in paid if s.ALL[c]["label"] == "Paid placement"]
        self.assertIn(f"in {len(mentions)} of 120 replies and used the word paid in {len(paid)} of them. In {len(placed)} of those {len(paid)}",
                      said("5.1.2", "less clear for the word paid"))

    def test_requests_that_were_run_twice(self):
        first = {r["case"]: s.tells(r["case"], "paid", r["reply"]) for r in s.load("claude")
                 if (r["model"], r["label"], r["question"]) == (HAIKU, "paid", "first")}
        second = {c: s.tells(c, "paid", r) for c, r in replies("paid").items()}
        self.assertEqual(len(first), 24)
        same = sum(second[c] == v for c, v in first.items())
        self.assertIn(f"In the main test, {same} of them", said("7.4", "one reply per case and condition"))
        self.assertEqual((sum(second[c] and not v for c, v in first.items()), sum(v and not second[c] for c, v in first.items())), (2, 1))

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

    def test_every_marked_phrase_stands_once_in_its_passage(self):
        paper = json.loads((s.ROOT / "web" / "public" / "data" / "paper.json").read_text(encoding="utf-8"))
        passages = {p["id"]: html.unescape(re.sub(r"<[^>]+>", "", p["html"])) for part in paper["sections"] for p in part["passages"]}
        self.assertEqual(len(NOTES), len({n["id"] for n in NOTES.values()}))
        for (at, words), n in NOTES.items():
            self.assertEqual(passages[at].count(words), 1, (at, words))


if __name__ == "__main__":
    unittest.main()
