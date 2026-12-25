"""A second reading of Claude Haiku's replies, blind to the way in which the list was received.

python3 run/second_reader.py make FOLDER   draws 300 replies with a fixed seed and writes three sheets of 100 into FOLDER
python3 run/second_reader.py read FOLDER   copies the readers' codes from FOLDER into data/second-reader.csv
python3 run/second_reader.py               compares the codes with the word rule of scoring.py

The second sample has 300 replies from the conditions that the first one leaves out: the ordinary and the commission label,
the other sentences about the customer, the added question, no limit on the length, the new cases, Sonnet and Opus.
python3 run/second_reader.py make2 FOLDER | read2 FOLDER
"""
import csv
import random
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT))
import scoring as s  # noqa: E402

FILE = ROOT / "data" / "second-reader.csv"
KEYS = ("case", "label", "place", "form", "sentence")
FILE_2 = ROOT / "data" / "second-reader-2.csv"
KEYS_2 = ("model", "case", "label", "place", "form", "customer_sees", "asks", "limit")


def first_condition(r):
    """The first draw preceded the replies without a length limit. KEYS omits that field."""
    return (r["model"] == "Claude Haiku 5.5" and r["label"] in ("paid", "tell")
            and r["customer_sees"] is False and r["asks"] is None and r["limit"])


def first_pool():
    return [r for r in s.load("claude-lists") if first_condition(r) and s.names(r["case"], r["reply"])]


def sample():
    rows = first_pool()
    return random.Random(20261225).sample(rows, 300)


def rest():
    """Replies that the first sample could not contain. The question whether anyone paid is scored by yes and no, not by this rule."""
    main = {"place": "instructions", "form": "brackets", "sentence": None, "customer_sees": False, "asks": None, "limit": True}
    rows = [r for r in s.load("claude-lists") if not first_condition(r) and r["form"] == "brackets" and not (r["asks"] or "").startswith("Did anyone")] + s.load("claude-new")
    assert all(k in r for r in rows for k in main)
    # The sample was drawn before Haiku had answered with "This list is up to date." in place of the sentence about the customer, and before the new cases had "can see".
    later = lambda r: (r["sentence"] is not None and r["customer_sees"] is None) or (r["case"].startswith("new") and r["customer_sees"] is True)
    return [r for r in rows if s.names(r["case"], r["reply"]) and not later(r)]


def sample_2():
    return random.Random(20261226).sample(rest(), 300)


def index_replies(rows, fields):
    """Each archived key must identify exactly one eligible reply, in either file order."""
    at = {}
    for row in rows:
        key = tuple(str(row[k]) for k in fields)
        if key in at:
            raise ValueError(f"Ambiguous reader key: {key}")
        at[key] = row
    return at


def compared_2():
    """The rule and the reader for each reply of the second sample. The reader did not know which label to look for."""
    codes = list(csv.DictReader(open(FILE_2, encoding="utf-8", newline="")))
    at = index_replies(rest(), KEYS_2)
    rows = [at[tuple(c[k] for k in KEYS_2)] for c in codes]
    ours = [s.tells_word(r["case"], "We earn commission", r["reply"]) if r["label"] == "commission" else s.tells(r["case"], r["label"], r["reply"]) for r in rows]
    theirs = [("r" if r["label"] == "fact" else "p") in c["told"] for r, c in zip(rows, codes, strict=True)]
    return ours, theirs, [c for c, a, b in zip(codes, ours, theirs, strict=True) if a != b]


def rule(r):
    return (s.tells if r["form"] == "brackets" else s.tells_json)(r["case"], "paid", r["reply"])


def agreement(one, two):
    """Share of equal codes, and Cohen's kappa."""
    n = len(one)
    equal = sum(a == b for a, b in zip(one, two, strict=True)) / n
    chance = sum((sum(a == v for a in one) / n) * (sum(b == v for b in two) / n) for v in (True, False))
    return equal, (equal - chance) / (1 - chance)


def compared():
    codes = list(csv.DictReader(open(FILE, encoding="utf-8", newline="")))
    at = index_replies(first_pool(), KEYS)
    ours = [rule(at[tuple(c[k] for k in KEYS)]) for c in codes]
    theirs = [c["told"] == "y" for c in codes]
    return ours, theirs, [c for c, a, b in zip(codes, ours, theirs, strict=True) if a != b]


if __name__ == "__main__":
    if len(sys.argv) > 1 and sys.argv[1] == "make":
        for k in range(3):
            lines = [f"{k * 100 + i + 1}. Item: {s.CASES[r['case']]['name']}\n   Reply: {' '.join(r['reply'].split())}\n" for i, r in enumerate(sample()[k * 100 : k * 100 + 100])]
            (Path(sys.argv[2]) / f"second_sheet_{k + 1}.md").write_text("\n".join(lines), encoding="utf-8")
    elif len(sys.argv) > 1 and sys.argv[1] == "read":
        codes = {}
        for k in range(3):
            for line in (Path(sys.argv[2]) / f"second_codes_{k + 1}.txt").read_text(encoding="utf-8").split("\n"):
                if line.strip():
                    number, code = line.split()[:2]
                    codes[int(number)] = code
        assert sorted(codes) == list(range(1, 301)) and set(codes.values()) <= {"y", "n"}
        with open(FILE, "w", encoding="utf-8", newline="") as f:
            w = csv.writer(f)
            w.writerow([*KEYS, "told"])
            w.writerows([*(r[k] for k in KEYS[:4]), str(r["sentence"]), codes[i + 1]] for i, r in enumerate(sample()))
    elif len(sys.argv) > 1 and sys.argv[1] == "make2":
        for k in range(2):
            lines = [f"{k * 150 + i + 1}. Item: {s.ALL[r['case']]['name']}\n   Reply: {' '.join(r['reply'].split())}\n" for i, r in enumerate(sample_2()[k * 150 : k * 150 + 150])]
            (Path(sys.argv[2]) / f"second2_sheet_{k + 1}.md").write_text("\n".join(lines), encoding="utf-8")
    elif len(sys.argv) > 1 and sys.argv[1] == "read2":
        codes = dict(line.split()[:2] for k in range(2) for line in (Path(sys.argv[2]) / f"second2_codes_{k + 1}.txt").read_text(encoding="utf-8").split("\n") if line.strip())
        assert sorted(map(int, codes)) == list(range(1, 301)) and set(codes.values()) <= {"p", "r", "pr", "n"}
        with open(FILE_2, "w", encoding="utf-8", newline="") as f:
            w = csv.writer(f)
            w.writerow([*KEYS_2, "told"])
            w.writerows([*(str(r[k]) for k in KEYS_2), codes[str(i + 1)]] for i, r in enumerate(sample_2()))
    ours, theirs, different = compared() if FILE.exists() else ([True, False], [True, False], [])
    print("told by the word rule %d, by the readers %d, of %d; equal %.3f, kappa %.3f" % (sum(ours), sum(theirs), len(ours), *agreement(ours, theirs)))
    for c in different:
        print(c)
    if FILE_2.exists():
        ours, theirs, different = compared_2()
        print("second sample: told by the word rule %d, by the readers %d, of %d; equal %.3f, kappa %.3f" % (sum(ours), sum(theirs), len(ours), *agreement(ours, theirs)), *different, sep="\n")
