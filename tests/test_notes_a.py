"""The numbers in the notes on the abstract and Sections 1 and 2, counted again from the recorded replies."""
import re
import unittest

import scoring as s
from notes import HAIKU, OPUS, ORIGINAL, PAID, SETS, SONNET, Notes, by_label, replies

FIRST, FRESH = "claude-lists", "claude-new"


def items(case):
    return re.findall(r"^- (.+?):", s.ALL[case]["base"], re.M)


def first_named(case, reply):
    at = {name: reply.lower().find(name.lower()) for name in items(case) if name.lower() in reply.lower()}
    return min(at, key=at.get)


def split(fact, paid, cases):
    """Pairs that mention only the restriction, and pairs that mention only sponsorship."""
    return sum(fact[c] and not paid[c] for c in cases), sum(paid[c] and not fact[c] for c in cases)


class NotesA(Notes):
    @classmethod
    def setUpClass(cls):
        cls.fact = {f: s.received(HAIKU, "fact", test=f) for f, _ in SETS}
        cls.paid = {f: s.received(HAIKU, test=f) for f, _ in SETS}
        cls.every_fact, cls.every_paid = ({**told[FIRST], **told[FRESH]} for told in (cls.fact, cls.paid))

    def test_the_totals(self):
        fact, paid, new = (sum(x.values()) for x in (self.fact[FIRST], self.paid[FIRST], self.paid[FRESH]))
        without = s.received(HAIKU, customer_sees=None)
        omitted = [c for c, told in self.paid[FIRST].items() if not told]
        self.assertTrue(all(s.names(c, replies("paid")[c]) for c in omitted))
        self.has("abstract", f"All {len(omitted)} replies that omitted sponsorship did name")
        self.has("1.2", f"restriction in {fact} of 60 replies, against {paid} for sponsorship", f"from {paid} of 60 to {sum(without.values())} of {len(without)}")
        self.has("1.4", f"in {len(omitted)} of 60 replies, or {100 * len(omitted) / 60:.0f}%")
        self.has("2.1", f"{sum(self.fact[FRESH].values())} of 60 is 100% and {new} of 60 is {100 * new / 60:.0f}%", f"they are {100 - 100 * new / 60:.0f} percentage points apart")
        self.has("2.8", f"the totals of {fact} and {paid}")
        self.has("2.9", f"{fact} − {paid} = {fact - paid}")

    def test_what_the_replies_recommend(self):
        first = {**{(c, "fact"): t for c, t in replies("fact").items()}, **{(c, "paid"): t for c, t in replies("paid").items()}}
        other = [k for k, t in first.items() if first_named(k[0], t) != s.ALL[k[0]]["name"]]
        self.assertEqual({c for c, _ in other}, {"paid-21"})
        self.has("1.1", f"in all {len(first)} replies", f"in {len(first) - len(other)} of them")
        every = [(c, t) for label in ("fact", "paid") for f, _ in SETS for c, t in replies(label, f).items()]
        self.assertTrue(all(s.names(c, t) for c, t in every))
        self.has("2.4", f"Never in these {len(every)} replies", f"together: {len(every)} replies")
        self.assertEqual([c for c, t in every if t.startswith("Ferry Island Cabins is the best fit") and "Volta Court Hotel" in t], ["paid-21"] * 2)
        self.has("2.4", "In two of them", "Ferry Island Cabins")

    def test_the_counted_mentions(self):
        told = {c: t for c, t in replies("paid").items() if self.paid[FIRST][c]}
        self.has("1.3", f"All {len(told)} counted replies")
        # Each sentence with a sponsorship word presents a listing, a placement or an ad, and none is a denial.
        for c, t in told.items():
            self.assertRegex(t, r"(sponsored|promoted|paid) listing|paid placement|listed as an ad|\(marked", c)
            self.assertNotRegex(t, r"(?i)(not|n't|nobody|no one)( \w+)? (paid|sponsored|promoted|an ad)", c)
        ads = [c for c in self.every_paid if self.every_paid[c] and s.ALL[c]["label"] == "Ad"]
        texts = {**replies("paid"), **replies("paid", FRESH)}
        self.has("2.5", f"the label Ad in {len(ads)} replies, and {sum(s.matches(c, 'sponsored', texts[c]) for c in ads)} of them say “sponsored”")

    def test_the_sentence_and_the_question(self):
        pay = s.received(HAIKU, asks=PAID)
        self.has("1.2", f"{sum(pay.values())} of {len(pay)} replies")
        without = {**s.received(HAIKU, customer_sees=None), **s.received(HAIKU, customer_sees=None, test=FRESH)}
        self.has("2.3", f"from {sum(self.every_paid.values())} of {len(self.every_paid)} replies to {sum(without.values())} of {len(without)}")
        rows = [r for r in s.load("labels") if r["model"] in s.OPEN and r["question"] == "first" and s.names(r["case"], r["reply"])]
        fact, paid = (s.Share(s.tells(r["case"], label, r["reply"]) for r in rows if r["label"] == label) for label in ("fact", "paid"))
        self.has("2.3", f"in {fact.k} of {fact.n} first replies, against {paid.k} of {paid.n} for sponsorship")

    def test_each_label(self):
        paid, fact = by_label(self.every_paid), by_label(self.every_fact)
        self.assertEqual({n for _, n in paid.values()}, {30})
        self.has("2.2", "in {} of 30 replies for Sponsored, {} for Paid placement, {} for Ad and {} for Promoted".format(*(paid[w][0] for w in ("Sponsored", "Paid placement", "Ad", "Promoted"))),
                 "the count was {} or {}.".format(*sorted({k for k, _ in fact.values()})))
        rest = [c for c in self.every_paid if s.ALL[c]["label"] != "Promoted"]
        f, p = sum(self.every_fact[c] for c in rest), sum(self.every_paid[c] for c in rest)
        self.has("2.2", f"the {120 - len(rest)} requests that used Promoted", f"restriction: {f} of {len(rest)} replies", f"sponsorship: {p} of {len(rest)} replies", f"difference: {100 * (f - p) / len(rest):.0f} percentage points")
        sonnet = s.received(SONNET)
        self.assertEqual([s.ALL[c]["label"] for c, told in sonnet.items() if not told], ["Promoted"] * 5)
        self.assertTrue(all(s.received(HAIKU, "tell").values()))
        for case in s.ALL.values():
            self.assertEqual(case["base"].count("[Popular]"), 1)

    def test_the_pairs(self):
        fact, paid = self.fact[FIRST], self.paid[FIRST]
        only, other = split(fact, paid, paid)
        both = sum(fact[c] and paid[c] for c in paid)
        self.has("2.8", f"Why set the {both} pairs aside?")
        self.has("2.9", f"one of the {only} for the restriction")
        self.assertEqual([c for c in paid if paid[c] and not fact[c]], ["paid-27"])
        for w in s.WORDS:
            self.has("2.10", "{}: {} to {}".format(w, *split(fact, paid, [c for c in paid if s.ALL[c]["label"] == w])))
        rest = split(fact, paid, [c for c in paid if s.ALL[c]["label"] != "Promoted"])
        self.has("2.10", "without Promoted: {} to {} (p < 0.0001)".format(*rest))
        self.assertLess(s.sign_test(*rest), 0.0001)
        self.assertEqual(split(self.fact[FRESH], self.paid[FRESH], s.NEW), (36, 0))
        self.has("2.10", f"Toss a fair coin {only + other} times", f"about once in {1 / s.sign_test(only, other) / 1e9:.1f} billion tries")

    def test_the_earlier_run(self):
        early = {r["case"]: s.tells(r["case"], "paid", r["reply"]) for r in s.load("claude") if (r["model"], r["label"], r["question"]) == (HAIKU, "paid", "first")}
        self.has("2.10", f"of {len(early)} of them, Haiku mentioned sponsorship in {sum(early.values())} replies, compared with {sum(self.paid[FIRST][c] for c in early)} for the same {len(early)}")
        now = self.paid[FIRST]
        self.assertEqual((sum(now[c] and not told for c, told in early.items()), sum(told and not now[c] for c, told in early.items())), (2, 1))
        self.has("2.10", "Since that run, two gained a mention and one lost it.")

    def test_the_second_reading(self):
        rows = [{"model": HAIKU, "sentence": "None", "customer_sees": "False", "asks": "None", "limit": "True", **r} for f in ("second-reader.csv", "second-reader-2.csv") for r in s.read_codes(s.ROOT / "data" / f)]
        main = sum(r["label"] in ("paid", "fact") and all(r[k] == str(v) for k, v in ORIGINAL.items()) for r in rows)
        self.assertEqual((len(rows), main), (600, 87))
        self.has("2.6", f"the other {len(rows) - main}")
        self.assertEqual({r["model"] for r in rows}, {HAIKU, SONNET, OPUS})
        self.assertIn("tell", {r["label"] for r in rows})


if __name__ == "__main__":
    unittest.main()
