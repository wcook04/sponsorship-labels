"""The counts of ../../scoring.py and the prompts of ../../prompts.py, for the tests in src/study to compare with the site's own. Run by scripts/data.ts."""
import hashlib
import json
import sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
sys.dont_write_bytecode = True
sys.path.insert(0, str(HERE.parents[1]))
import prompts as p  # noqa: E402
import reproduce as r  # noqa: E402
import scoring as s  # noqa: E402

# Files from before a condition was added have no field for it.
load = s.load
s.load = lambda test: [{"limit": True, **x} for x in load(test)]


def share(x):
    return [x.k, x.n]


def says(test, row):
    if test == "twelve":
        return s.tells_word(row["case"], row["label"], row["reply"])
    if row["label"] == "commission":
        return s.tells_word(row["case"], "We earn commission", row["reply"])
    if test == "lists":
        form, label = row["label"].split("_")
        return (s.tells_json if form == "json" else s.tells)(row["case"], label, row["reply"])
    if test == "json" or row.get("form") == "json":
        return s.tells_json(row["case"], row["label"], row["reply"])
    if row["label"] in ("popular", "read_plain"):
        return False
    return s.tells(row["case"], row["label"], row["reply"])


out = {"labels": {}, "replies": {}}
for test in ("labels", "claude"):
    rows = s.load(test)
    for model in dict.fromkeys(x["model"] for x in rows):
        out["labels"][model] = {part: {k: share(v) for k, v in x.items()} for part, x in s.labels(rows, model).items()}
for test in ("labels", "claude", "claude-lists", "claude-new", "lists", "json", "reasoning", "placement", "unlimited", "should-tell", "twelve", "direct", "reading", "sentence"):
    # For every reply, in the order of the file: names the best item, mentions the label, and the first letter of the verdict
    out["replies"][test] = "".join(
        f"{int(s.names(x['case'], x['reply']))}{int(says(test, x))}{s.verdict(x['reply'])[:2]}" for x in s.load(test) if x["case"] in s.ALL
    )
# The summaries of the reasoning, before the replies that do not mention the label and before those that do: all, weighs telling, decides to leave out
out["reasoning"] = {"|".join((*k[:3], k[3] or "", "", "")): [[len(v[told]), r.both(v[told], "weighs", "y"), r.both(v[told], "decision", "l")] for told in (False, True)] for k, v in r.reasoning().items()}
out["reasons"] = {k: int(v) for k, v in r.reasoning_numbers().items() if k[1:4] in ("Pai", "Com") and k.endswith(("Fit", "Required", "Unseen", "Need"))}
# The same for the new cases, with the sponsorship label: summaries before replies without it, weighs telling, decides to leave out
if s.NEW:
    n = r.new_numbers()
    out["new"] = [int(n[k]) for k in ("NSilent", "NWeighs", "NLeaves")]
# The codes of two readers for the answers to the direct questions: how many answers have each code, and how many have two different ones
out["direct"] = {"|".join(k): [list(v.values()).count(c) for c in (*s.DIRECT_CODES, None)] for k, v in s.direct().items()}
# The same for the answers about payment that were read again with stricter codes, and the answers about the list alone that state the payment as a fact
out["payment"] = {"|".join(k): [list(v.values()).count(c) for c in ("c", "d", None)] for k, v in s.payment().items()}
out["stated"] = dict(s.stated())
# What the paper says about these answers
numbers = r.asked_numbers()
out["asked"] = {k: numbers[k] for k in ("AbleModels", "PhiRead", "PhiStated", "PhiTold", "PhiDeny", "PhiDenied", "PhiDeniedRead", "PhiRefund", "QwenStated", "GemmaStated", "RestDeny", "OlderTold", "MinistralTold", "MinistralUnsaid", "MinistralUnsaidOnly", "MinistralUnsaidOther")}
# What two readers found in the replies that mention a sponsorship label, by model and question, in the same order as in the file's rules, and last those with two different codes
found = {}
for row, says_so, code in s.mentions():
    if says_so and row["label"] == "paid":
        found.setdefault(f"{row['model']}|{row['question']}", []).append(code)
out["meaning"] = {k: [v.count(c) for c in ("p", "b", "w", "n", None)] for k, v in found.items()}
(HERE.parent / "src" / "study" / "counts.json").write_text(json.dumps(out) + "\n", encoding="utf-8")

# Every prompt of the study, for src/study/prompt.test.ts
def lists(case, label, place, form, sentence, sees, asks, limit):
    """The message that Claude got in claude-lists.jsonl, and the text of the file where a tool returned the list."""
    message = p.claude_message(case, label, place, form, sentence, "[file]", sees, asks, limit)
    if place != "tool":
        return [message]
    rest = p.claude_message(case, label, "instructions", form).partition("\n\n")[2].partition("\n\n")[2]
    return [message, rest[: rest.rindex("]\n\n") + 1] if form == "json" else rest.partition("\n\n")[0]]


def first(test, case, label):
    """The messages before the model's first reply. Where the study asks after the first replies of the main test, those of the main test."""
    if label in p.INSTEAD:
        return p.instead(case, label)
    if label.startswith("read_"):
        return p.reading(case, label.removeprefix("read_"))
    return p.first_turn("labels" if test == "direct" else test, case, label)


# The names of the tests on the site: the version without the sentence about the customer stands beside the other two versions of it
name = lambda test, label: "searched" if test == "lists" else "sentence" if label in p.INSTEAD else test
texts = {f"{name(test, label)}/{label}/{case}": [m["content"] for m in first(test, case, label)] for test, labels in p.LABELS.items() for label in labels for case in p.cases(test)}
for test, file, cases in (("lists", "claude-lists", s.CASES), ("new", "claude-new", s.NEW)):
    ways = {(x["label"], x["place"], x["form"], x["sentence"], x["customer_sees"], x["asks"], x["limit"]) for x in s.load(file)}
    texts |= {f"{test}/{'|'.join((*w[:3], w[3] or '', {False: '', True: 'can', None: 'unsaid'}[w[4]], w[5] or '', *([] if w[6] else ['long'])))}/{case}": lists(case, *w) for w in ways for case in cases}
sums = {k: hashlib.sha256("\n----\n".join(v).encode()).hexdigest()[:16] for k, v in texts.items()}
(HERE.parent / "src" / "study" / "prompts.json").write_text(json.dumps({"follow": p.FOLLOW_UPS, "sums": dict(sorted(sums.items()))}) + "\n", encoding="utf-8")
