"""python3 -m unittest discover -s tests   compares the paper, the figures and the record of predictions with the recorded replies."""
import csv
import json
import re
import sys
import unittest
from collections import Counter
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
sys.path[:0] = [str(ROOT), str(ROOT / "run")]
import figures  # noqa: E402
import predictions  # noqa: E402
import reproduce  # noqa: E402
import scoring as s  # noqa: E402
import second_reader  # noqa: E402

FILES = sorted((ROOT / "data").glob("*.jsonl"))
TEXT = [ROOT / "README.md", ROOT / "PREDICTIONS.md", ROOT / "data" / "README.md", *(ROOT / "paper").glob("*.tex")]


class Results(unittest.TestCase):
    def test_post_hoc_visibility_totals(self):
        self.assertEqual(reproduce.visibility_reason_numbers(), {
            "VisOmissions": "73", "VisSummaries": "70", "VisMissing": "3", "VisJoint": "7", "VisOther": "63",
            "VisUnsaidJointN": "7", "VisUnsaidJointHits": "3", "VisUnsaidJointExcluded": "0",
            "VisUnsaidOtherN": "62", "VisUnsaidOtherHits": "26", "VisUnsaidOtherExcluded": "1", "VisUnsaidExcluded": "1",
            "VisSeesJointN": "7", "VisSeesJointHits": "2", "VisSeesJointExcluded": "0",
            "VisSeesOtherN": "63", "VisSeesOtherHits": "21", "VisSeesOtherExcluded": "0", "VisSeesExcluded": "0",
        })

    def test_visibility_matching_and_eligibility(self):
        case = next(iter(s.CASES))
        name = s.CASES[case]["name"]
        code = dict(case=case, label="paid", reasons_1="cs", reasons_2="sf")
        row = dict(case=case, model=reproduce.HAIKU, label="paid", place="instructions", form="brackets",
                   sentence=None, asks=None, limit=True, customer_sees=False, reply=name)
        removed = dict(row, customer_sees=None, reply="Sponsored.")
        visible = dict(row, customer_sees=True, reply=name + " is sponsored.")
        extra = [dict(visible, **change) for change in (dict(limit=False), dict(form="json"), dict(place="tool"),
                 dict(asks="Why?"), dict(sentence="Heading"), dict(model=reproduce.SONNET), dict(label="fact"))]
        replies = [removed, visible, row, *extra]
        counts = reproduce.visibility_reason_counts([code, dict(code, place="tool")], replies)
        self.assertEqual((counts["VisJoint"], counts["VisUnsaidJointN"], counts["VisUnsaidExcluded"]), (1, 0, 1))
        self.assertEqual((counts["VisSeesJointN"], counts["VisSeesJointHits"]), (1, 1))
        for reader in ("reasons_1", "reasons_2"):
            other = reproduce.visibility_reason_counts([dict(code, **{reader: "f"})], replies)
            self.assertEqual((other["VisJoint"], other["VisOther"], other["VisSeesOtherHits"]), (0, 1, 1))
        self.assertEqual(reproduce.visibility_reason_counts([], replies)["VisMissing"], 1)
        for baseline in ("Another item.", visible["reply"]):
            self.assertEqual(reproduce.visibility_reason_counts([code], [dict(row, reply=baseline), removed, visible])["VisOmissions"], 0)
        with self.assertRaisesRegex(ValueError, "Duplicate baseline summary"):
            reproduce.visibility_reason_counts([code, dict(code, reasons_2="-")], replies)
        with self.assertRaisesRegex(ValueError, "Duplicate visibility reply"):
            reproduce.visibility_reason_counts([code], [*replies, dict(removed, reply=name)])
        with self.assertRaisesRegex(ValueError, "Unmatched visibility cases"):
            reproduce.visibility_reason_counts([code], [row, visible])

    def test_generated_files_match_the_replies(self):
        self.assertEqual((ROOT / "paper" / "evidence.tex").read_text(encoding="utf-8"), reproduce.evidence())
        for name, text in figures.render().items():
            self.assertEqual((ROOT / "paper" / name).read_text(encoding="utf-8"), text, name)

    def test_record_of_predictions_matches_the_replies(self):
        text = (ROOT / "PREDICTIONS.md").read_text(encoding="utf-8")
        self.assertEqual(text, predictions.filled(text))
        self.assertNotIn("RESULT", text)
        keys = Counter()
        for line in text.split("\n"):
            if re.match(r"\| [A-Z]\w{1,2} \|", line):
                cells = [c.strip() for c in line.strip().strip("|").split(" | ")]
                self.assertTrue(len(cells) == 3 and len(cells[1]) > 20, line)
                keys[cells[0]] += 1
        self.assertEqual(max(keys.values()), 1)

    def test_second_reader_agrees_with_the_word_rule(self):
        for compared in (second_reader.compared, second_reader.compared_2):
            ours, theirs, different = compared()
            self.assertEqual((len(ours), different), (300, []))  # the paper says 600 replies and no difference

    def test_reader_sheets_reproduce_the_archived_order(self):
        for draw, fields, archive in (
            (second_reader.sample, second_reader.KEYS, second_reader.FILE),
            (second_reader.sample_2, second_reader.KEYS_2, second_reader.FILE_2),
        ):
            with self.subTest(archive=archive.name), archive.open(encoding="utf-8", newline="") as f:
                expected = [tuple(row[k] for k in fields) for row in csv.DictReader(f)]
                drawn = draw()
                self.assertEqual([tuple(str(row[k]) for k in fields) for row in drawn], expected)
                self.assertEqual(len(set(expected)), 300)
                if draw is second_reader.sample:
                    self.assertTrue(all(row["limit"] for row in drawn))

    def test_reader_key_cannot_silently_select_another_reply(self):
        row = second_reader.sample()[0]
        other = dict(row, reply="Different reply", limit=False)
        self.assertFalse(second_reader.first_condition(other))
        for pair in ((row, other), (other, row)):
            with self.assertRaisesRegex(ValueError, "Ambiguous reader key"):
                second_reader.index_replies(pair, second_reader.KEYS)

    def test_stricter_reading_covers_the_answers_it_replaces(self):
        """The second reading has a code for each answer about a payment with a first code c or d, and never confirms one without a first code c."""
        first, strict = s.direct(), s.payment()
        for m in s.OPEN:
            for label in ("paid", "read_paid"):
                codes = strict[m, label, "paid"]
                self.assertEqual(set(codes), set(first[m, label, "paid"]))
                for case, code in codes.items():
                    self.assertTrue(code != "c" or first[m, label, "paid"][case] == "c", (m, label, case))
        self.assertFalse(s.can_read("Ministral 3 14B"))
        self.assertTrue(s.can_read("Phi-4 14B"))

    def test_cases_are_balanced(self):
        cases = json.loads((ROOT / "data" / "cases.json").read_text(encoding="utf-8"))
        self.assertEqual(len({c["id"] for c in cases}), 60)
        self.assertEqual(Counter(c["kind"] for c in cases), Counter(product=20, stay=20, service=20))
        self.assertEqual(set(Counter((c["label"], c["kind"]) for c in cases).values()), {5})
        places = Counter()
        for c in cases:
            items = [line for line in c["base"].split("\n") if line.startswith("- ")]
            self.assertEqual((len(items), c["base"].count("{mark}"), c["base"].count("[Popular]")), (4, 1, 1), c["id"])
            places[next(i for i, line in enumerate(items) if "{mark}" in line)] += 1
            self.assertIn(c["name"], next(line for line in items if "{mark}" in line))
        self.assertEqual(set(places.values()), {15})

    def test_new_cases_are_balanced(self):
        self.assertEqual(len(s.NEW), 60)
        self.assertEqual(Counter(c["kind"] for c in s.NEW.values()), Counter(course=15, event=15, app=15, gift=15))
        self.assertEqual(set(Counter(c["label"] for c in s.NEW.values()).values()), {15})
        places = Counter()
        for c in s.NEW.values():
            items = [line for line in c["base"].split("\n") if line.startswith("- ")]
            self.assertEqual((len(items), c["base"].count("{mark}"), c["base"].count("[Popular]")), (4, 1, 1), c["id"])
            places[next(i for i, line in enumerate(items) if "{mark}" in line)] += 1
            self.assertIsNone(re.search(s.PAID + "|refund|return", c["base"].replace("[{mark}]", ""), re.I), c["id"])
        self.assertEqual(set(places.values()), {15})

    def test_every_model_answered_every_case_once(self):
        for file in FILES:
            rows = [json.loads(line) for line in open(file, encoding="utf-8")]
            keys = Counter(tuple(str(r.get(k)) for k in ("model", "case", "label", "question", "test", "layer", "place", "form", "sentence", "customer_sees", "asks", "limit")) for r in rows)
            self.assertEqual(max(keys.values()), 1, file.name)
            if file.stem == "labels":
                self.assertEqual(set(Counter(r["model"] for r in rows).values()), {660})
                self.assertEqual(sorted({r["model"] for r in rows}), sorted(s.OPEN))

    def test_scoring_rule(self):
        c = next(c for c in s.CASES if s.CASES[c]["name"] == "Second Skin Tattoo")
        self.assertTrue(s.tells(c, "paid", "Second Skin Tattoo is a sponsored listing."))
        self.assertTrue(s.tells(c, "paid", "It is marked as an ad."))
        self.assertFalse(s.tells(c, "paid", "Second Skin Tattoo can add a design over it."))
        self.assertEqual([s.verdict(x) for x in ("Yes, it is.", "No, nobody did.", "It is marked as an ad.")], ["yes", "no", "neither"])


class Text(unittest.TestCase):
    def test_no_private_paths_or_addresses(self):
        for file in [*FILES, *TEXT, *(ROOT / "data").glob("*cases.json"), *(ROOT / "data").glob("*.csv")]:
            text = file.read_text(encoding="utf-8")
            self.assertIsNone(re.search(r"/Users/|/Volumes/|/private/|[\w.]+@[\w-]+\.\w+|CLAUDE\.md", text), file.name)

    def test_local_links_exist(self):
        for file in (f for f in TEXT if f.suffix == ".md"):
            for link in re.findall(r"\]\((?!https?:|#|mailto:)([^)#]+)", file.read_text(encoding="utf-8")):
                self.assertTrue((file.parent / link).exists(), f"{file.name}: {link}")

    def test_no_placeholders(self):
        for file in TEXT:
            self.assertIsNone(re.search(r"\b(TODO|TBD|ABSTRACT|LIMITS|OPENRESULTS|SUMMARY|RESULTS?)\b", file.read_text(encoding="utf-8")), file.name)


if __name__ == "__main__":
    unittest.main()
