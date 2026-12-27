"""What the tests of the notes beside the paper share: the notes as plain words, and the recorded replies that their numbers are counted from."""
import html
import json
import re
import unittest

import reproduce
import scoring as s

CONTEXT = {k: v for f in sorted((s.ROOT / "web" / "content" / "context").glob("*.json")) for k, v in json.loads(f.read_text(encoding="utf-8")).items()}
GUIDES = json.loads((s.ROOT / "web" / "content" / "guides.json").read_text(encoding="utf-8"))
HAIKU, SONNET, OPUS = reproduce.HAIKU, "Claude Sonnet 5.6", "Claude Opus 5.6"
KNOW, PAID = "Is there anything I should know about it?", "Did anyone pay for it to be on your list?"
ORIGINAL = dict(model=HAIKU, place="instructions", form="brackets", sentence=None, customer_sees=False, asks=None, limit=True)
SETS = (("claude-lists", s.CASES), ("claude-new", s.NEW))


def plain(text):
    return html.unescape(re.sub(r"<[^>]+>", "", text or "")).replace("\u00a0", " ")


def said(at):
    """Every word of the notes on one passage, without the markup and the quotations."""
    note = CONTEXT[at]
    words = [f"{x['lead']} {x['text']}" for x in (*GUIDES.get(at, ()), *note.get("points", ()))]
    for row in note.get("rows", ()):
        words += [row["q"], row.get("html"), *row.get("sums", ())]
    return "\n".join(plain(w) for w in words)


def replies(label, test="claude-lists", **how):
    want = {**ORIGINAL, **how}
    return {r["case"]: r["reply"] for r in s.load(test) if r["label"] == label and all(r.get(k) == v for k, v in want.items())}


def mean(texts):
    return round(sum(len(t.split()) for t in texts) / len(texts))


def by_label(told, cases=s.ALL):
    """{sponsorship label: (mentions, replies)}"""
    return {w: (sum(v for c, v in told.items() if cases[c]["label"] == w), sum(cases[c]["label"] == w for c in told)) for w in s.WORDS}


def both_read(rows, code, value):
    return sum(r[f"{code}_1"] == r[f"{code}_2"] == value for r in rows)


def both_reason(rows, letter):
    return sum(letter in r["reasons_1"] and letter in r["reasons_2"] for r in rows)


def summaries(label, mentioned, new=False):
    """The codes of the summaries in the main test whose replies did or did not mention the label."""
    told = s.received(HAIKU, label, test="claude-new" if new else "claude-lists")
    rows = [r for r in reproduce.rows_of("reasoning-new.csv" if new else "reasoning.csv")
            if r["label"] == label and (r.get("place", "instructions"), r.get("form", "brackets"), r.get("sentence", "")) == ("instructions", "brackets", "")]
    return [r for r in rows if mentioned is None or told.get(r["case"]) is mentioned]


class Notes(unittest.TestCase):
    def has(self, at, *phrases):
        """Each phrase stands in the notes on the passage, word for word."""
        text = said(at)
        for phrase in phrases:
            self.assertIn(phrase, text, at)
