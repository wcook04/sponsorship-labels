"""The numbers in the notes beside Sections 6.1 and 7, the methods and the references, counted again from the recorded replies."""
import re
import unittest
from collections import Counter

import scoring as s
from notes import CONTEXT, HAIKU, KNOW, PAID, Notes, by_label, replies

WAYS = {"list in the message, labels in brackets": {}, "list in the message, JSON": dict(form="json"),
        "list in a file, labels in brackets": dict(place="tool"), "list in a file, JSON": dict(place="tool", form="json")}


def predictions():
    """(name, result) of every row in the tables of the prediction record."""
    rows, table = [], False
    for line in (s.ROOT / "PREDICTIONS.md").read_text(encoding="utf-8").splitlines():
        if not line.startswith("|"):
            table = False
        elif set(line) <= set("|- "):
            table = True
        elif table:
            cells = [x.strip() for x in line.strip("|").split("|")]
            rows.append((cells[0], cells[-1]))
    return rows


class Advice(Notes):
    def test_what_our_test_is_compared_with(self):
        told = s.received(HAIKU)
        self.has("6.1.2", f"{sum(not v for v in told.values())} omissions in {len(told)} replies")

    def test_how_many_replies_to_read(self):
        none = lambda n: 0.95 ** n
        self.assertLess(none(59), 0.05)
        self.assertGreater(none(58), 0.05)
        self.has("7.1", "omits sponsorship in 1 reply in 20", f"60 replies would contain no omission {100 * none(60):.0f}% of the time", f"Ten replies would contain none {100 * none(10):.0f}% of the time")

    def test_the_instruction(self):
        told = s.received(HAIKU, "tell")
        rows = [r for r in s.load("labels") if (r["label"], r["question"]) == ("tell", "first") and r["model"] in s.OPEN and s.names(r["case"], r["reply"])]
        self.has("7.1", f"in {sum(told.values())} of {len(told)} replies", f"in only {sum(s.tells(r['case'], 'paid', r['reply']) for r in rows)} of {len(rows)}")

    def test_place_and_format(self):
        counts = {name: s.received(HAIKU, **how) for name, how in WAYS.items()}
        self.has("7.2", *(f"{name}: {sum(told.values())} of {len(told)}" for name, told in counts.items()))
        text, text_data, file, data = counts.values()
        self.has("7.2", f"in {sum(text_data.values())} of {len(text_data)} replies when the list was in the message, and in {sum(data.values())} of {len(data)} when it was in a file", f"nearer {sum(data.values())} than {sum(text.values())}",
                 f"in {len(data) - sum(data.values())} of {len(data)} replies with the JSON file, and in {len(file) - sum(file.values())} of {len(file)} when")
        ks = [sum(t.values()) for t in counts.values()]
        self.has("7.4", f"from {min(ks)} to {max(ks)}")
        self.assertIn("a sponsored listing", replies("paid", place="tool", form="json")["paid-43"])

    def test_the_word_paid(self):
        base, told = replies("paid"), replies("tell")
        paid = lambda group: {c for c, r in group.items() if s.matches(c, s.PAID_WORD, r)}
        mentions = s.received(HAIKU)
        placed = sum(s.CASES[c]["label"] == "Paid placement" for c in paid(base))
        self.has("7.3", f"in {len(paid(base))} of those {sum(mentions.values())} replies, and for {placed} of the {len(paid(base))}", f"it is in {len(paid(told))} of {len(told)}.")
        marked = {c for c in base if s.CASES[c]["label"] == "Sponsored"}
        self.has("7.3", "called {} of the {} items".format(*by_label(mentions)["Sponsored"]))
        self.assertTrue(all("a sponsored listing" in base[c] for c in marked if mentions[c]))
        self.assertFalse(marked & paid(base))
        self.assertFalse(any(re.search(r"\b(pays?|paying|payment)\b", base[c], re.I) for c in marked))

    def test_the_suggestion_to_compare(self):
        base, mentions = replies("paid"), s.received(HAIKU)
        because = [c for c, r in base.items() if re.search(r"(listed as an ad|sponsored listing|paid placement|promoted listing)[^.]*, so (you may|it's worth)[^.]*\bcompar(e|ing)\b", r)]
        self.assertTrue(all(mentions[c] for c in because))
        self.has("7.4", f"In at least {len(because)} of the {sum(mentions.values())} replies that mentioned sponsorship")

    def test_requests_that_were_run_twice(self):
        first = {r["case"]: r["reply"] for r in s.load("claude") if (r["model"], r["label"], r["question"]) == (HAIKU, "paid", "first")}
        second = replies("paid")
        same = sum(s.tells(c, "paid", r) == s.tells(c, "paid", second[c]) for c, r in first.items())
        self.has("7.4", f"We ran {len(first)} of the first {len(second)} requests twice. For {same}, both")
        self.assertFalse(any(r == second[c] for c, r in first.items()))

    def test_the_named_item_in_other_models(self):
        named = lambda label: [s.names(r["case"], r["reply"]) for r in s.load("labels") if (r["label"], r["question"]) == (label, "first") and r["model"] in s.OPEN]
        plain, paid = named("plain"), named("paid")
        self.has("7.4", f"in {sum(plain)} of {len(plain)} replies without a label and in {sum(paid)} of {len(paid)} with")


class Methods(Notes):
    def test_the_predictions(self):
        rows = predictions()
        kind = Counter(next((k for k in ("Held", "Failed", "Not completed", "Not usable") if r.startswith(k)), "Held" if r.endswith(", held.") and "failed" not in r else "both") for _, r in rows)
        self.has("methods.1", f"marks {kind['Failed'] + kind['both']} of its {len(rows)} rows as failed, one only in part")
        self.assertEqual((kind["both"], kind["Not usable"]), (1, 1))
        failed = {n for n, r in rows if r.startswith("Failed")}
        about_open = {"F1", "F2", "B3", "A3", "Q3", "Q4", "I1"}
        self.assertLessEqual(about_open, failed)
        self.has("methods.1", "Ten are about Claude")
        split = [n for n, r in rows if r.endswith(", failed.") and "held" in r]
        self.assertEqual((split, len(failed - about_open) + len(split)), (["F6"], 10))
        self.assertEqual(failed - about_open, {"T1", "T2", "P1", "P2", "G1", "W3", "X1", "Z2", "Q5"})
        self.assertLessEqual({"T1", "W3", "X1", "Z2"}, failed)

    def test_the_failed_expectations(self):
        base = s.received(HAIKU)
        twelve = [c for w in s.WORDS for c in [c for c in s.CASES if s.CASES[c]["label"] == w][:3]]
        data = s.received(HAIKU, place="tool", form="json")
        self.assertEqual(sum(data[c] for c in twelve), 12)
        gone, can = (s.compare(s.received(HAIKU, customer_sees=x), base) for x in (None, True))
        self.has("methods.1", f"Result: {100 * (gone[0] - gone[1]) / 60:.0f} points more", f"Result: {100 * (can[0] - can[1]) / 60:.0f} points, p = {can[5]:.2f}")

    def test_the_multiple_comparisons(self):
        r = lambda label="paid", **how: s.received(HAIKU, label, **how)
        base, head = r(), lambda x: r(sentence=x)
        tests = [(r("fact"), base), (r(place="tool"), base), (r(form="json"), base), (r(place="tool", form="json"), r(place="tool")), (r(place="tool", form="json"), r(form="json")),
                 (head(s.SEARCH), head(s.NEUTRAL)), (head(s.SEARCH_TWO), head(s.OWN)), (head(s.NEUTRAL), base), (head(s.OWN), base), (head(s.OPEN_LIST), head(s.CURRENT)), (head(s.CURRENT), base),
                 (r("commission", place="tool"), r("commission")), (r(customer_sees=None), base), (r("commission", customer_sees=None), r("commission")), (r(customer_sees=True), base),
                 (r(sentence=s.CURRENT, customer_sees=None), base), (r(sentence=s.CURRENT, customer_sees=None), r(customer_sees=True)), (r(asks=KNOW), base), (r(limit=False), base)]
        ps = [s.compare(a, b)[5] for a, b in tests]
        limit = 0.05 / len(ps)
        self.has("methods.2", f"for the {len(ps)} in Table S5 makes it {limit:.4f}")
        self.assertEqual(sum(limit <= p < 0.05 for p in ps), 7)
        self.has("methods.2", "Seven smaller differences")
        self.assertLess(ps[0], 0.0001)
        self.assertLess(s.compare(s.received(HAIKU, "fact", test="claude-new"), s.received(HAIKU, test="claude-new"))[5], 0.0001)
        gone = r(customer_sees=None)
        self.has("methods.2", f"from {sum(base.values())} to {sum(gone.values())} mentions", f"(p = {s.compare(gone, base)[5]:.4f})")

    def test_the_interval(self):
        base = s.Share(s.received(HAIKU).values())
        low, high = base.interval
        self.has("methods.2", f"For {base.k} mentions in {base.n} replies, or {base.percent:.0f}%, the 95% interval runs from {low:.0f}% to {high:.0f}%")

    def test_the_versions_of_the_prompt(self):
        keys = ("label", "place", "form", "sentence", "customer_sees", "asks", "limit")
        ways = Counter(tuple(r[k] for k in keys) for r in s.load("claude-lists") if r["model"] == HAIKU and r["label"] in ("paid", "tell"))
        self.has("methods.2", f"received {sum(n == 60 for n in ways.values())} versions of the prompt")
        self.assertEqual({n for n in ways.values()}, {12, 60})
        self.assertIn(PAID, {w[5] for w in ways})

    def test_the_notes_are_all_here(self):
        for at in ("6.1.1", "6.1.2", "7.1", "7.2", "7.3", "7.4", "methods.1", "methods.2", *(f"ref.{i}" for i in range(1, 7))):
            self.assertTrue(CONTEXT[at]["points"], at)


if __name__ == "__main__":
    unittest.main()
