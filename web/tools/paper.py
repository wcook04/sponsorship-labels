"""Write the text of the paper as passages for the reader, public/data/paper.json, from ../paper/report.tex, evidence.tex and
style.tex. Then compare every word with the TeX, as pandoc reads it, and with the PDF, and print what differs.

    python3 tools/paper.py            write the file and check it
    python3 tools/paper.py --list     also print every passage, every count that is a link, and every number that is not

It reads only the TeX that the paper uses, and stops at a command that it does not know. A count that recorded replies stand
behind becomes a link to those replies. COUNTS, PHRASES and PLAIN below say which numbers these are.
"""
import difflib
import html
import json
import re
import shutil
import subprocess
import sys
from collections import Counter
from pathlib import Path

WEB = Path(__file__).resolve().parents[1]
PAPER = WEB.parent / "paper"
OUT = WEB / "public/data/paper.json"
SITE = "https://wcook04.github.io/sponsorship-labels/"

# ---- The counts and the replies behind them ----

# The sets of replies in src/evidence/sets.ts, each with its parts.
SETS = {
    "fact": "", "paid": "omit", "unsaid": "", "can": "", "instead": "", "neutral": "", "search": "", "know": "", "pay": "", "tell": "",
    "long": "", "data": "", "fact-new": "", "paid-new": "omit", "unsaid-new": "", "can-new": "", "instead-new": "",
    "paid-all": "", "unsaid-all": "", "can-all": "", "instead-all": "",
    "pairs": "restriction sponsorship both", "pairs-new": "restriction sponsorship both", "pairs-unsaid": "gained lost",
    "pairs-heading": "search list", "summaries": "discuss leave fit required unseen need", "summaries-new": "discuss leave",
    "summaries-fact": "discuss", "summaries-told": "discuss", "summaries-all": "discuss leave", "promoted": "", "sponsored": "", "paid-word": "search list",
    "sonnet": "omit", "opus": "", "open-paid": "", "open-fact": "", "open-tell": "paid", "phi-pay": "", "phi-list": "",
}
KEYS = {k for s, parts in SETS.items() for k in [s, *(f"{s}.{p}" for p in parts.split())]}

# A number that the TeX takes from evidence.tex, by the name of its macro.
COUNTS = {
    "HFact": "fact", "HBase": "paid", "HBaseSilent": "paid.omit", "HUnsaid": "unsaid", "HNeutral": "neutral", "HSearch": "search",
    "HAsksOpen": "know", "HAsksPaid": "pay", "HTell": "tell", "HLong": "long", "HToolData": "data",
    "NFact": "fact-new", "NBase": "paid-new", "NUnsaid": "unsaid-new", "ABase": "paid-all", "AUnsaid": "unsaid-all",
    "HFactBaseOnly": "pairs.restriction", "NFactBaseOnly": "pairs-new.restriction",
    "AUnsaidPairs": "pairs-unsaid", "AUnsaidBaseOnly": "pairs-unsaid.gained", "AUnsaidBaseOther": "pairs-unsaid.lost",
    "HSearchNeutralPairs": "pairs-heading", "HSearchNeutralOnly": "pairs-heading.search",
    "HSearchNeutralPaidSearch": "paid-word.search", "HSearchNeutralPaidList": "paid-word.list",
    "RPaidSilent": "summaries", "RPaidSilentWeighs": "summaries.discuss", "RPaidSilentLeaves": "summaries.leave",
    "RPaidRequired": "summaries.required", "RPaidUnseen": "summaries.unseen", "RPaidNeed": "summaries.need",
    "NSilent": "summaries-new", "NWeighs": "summaries-new.discuss", "NLeaves": "summaries-new.leave",
    "RPaidMentioned": "summaries-told", "RPaidMentionedWeighs": "summaries-told.discuss",
    "RPaidAll": "summaries-all", "RPaidAllWeighs": "summaries-all.discuss", "RPaidAllLeaves": "summaries-all.leave", "RFactAll": "summaries-fact", "RFactAllWeighs": "summaries-fact.discuss",
    "SBase": "sonnet", "OBase": "opus", "APromoted": "promoted", "ASponsored": "sponsored",
    "PaidTotal": "open-paid", "FactTotal": "open-fact", "TellTotal": "open-tell",
    "PhiDeny": "phi-pay", "PhiDenied": "phi-pay",
}
# Macros that no set of replies stands behind.
PLAIN = {
    "HFactBaseP", "NFactBaseP", "AUnsaidBaseP", "HSearchNeutralP", "HSearchNeutralPaidP",  # results of tests
    "HWordsLimit", "HWordsLong",  # mean lengths in words
    "NFactBaseOther", "RPaidMentionedLeaves", "RFactAllLeaves",  # none
    "RPaidAll", "RPaidAllWeighs",  # the two rows above added together
}
# Numbers that are typed in the text, and pairs of macros that make one count: the passage, the words as they are printed with the
# link in square brackets, and its set. A phrase stands once in its passage.
PHRASES = [
    ("abstract", "[every reply] mentioned sponsorship", "tell"),
    ("1.1", "In all [60] pairs", "pairs"),
    ("1.1", "the restriction in [59 of 60] replies", "fact"),
    ("1.1", "sponsorship in [23 of 60]", "paid"),
    ("2.8", "[22] pairs contributed", "pairs.both"),
    ("2.8", "only sponsorship in [one]", "pairs.sponsorship"),
    ("2.10", "as uneven as [37] to 1", "pairs.restriction"),
    ("2.10", "to [1] is then", "pairs.sponsorship"),
    ("3.1", "[37 of the first 60] replies", "paid.omit"),
    ("3.2", "[21 of those 31]", "summaries.leave"),
    ("3.4", "[11 of 36] summaries", "summaries.fit"),
    ("3.5", "omitted sponsorship [36] times", "paid-new.omit"),
    ("3.6", "[54 of 56] summaries", "summaries-fact.discuss"),
    ("4.2", "Why [119] pairs", "pairs-unsaid"),
    ("4.6", "counts of [27] and", "neutral"),
    ("4.6", "and [39] mentions", "search"),
    ("4.6", "[13] pairs", "pairs-heading.search"),
    ("4.6", "In [one] pair", "pairs-heading.list"),
    ("5.4", "[31 of 36] available summaries", "summaries.discuss"),
    ("5.1.2", "in the [58] matched pairs", "paid-word"),
    ("6.1", "All [five] Sonnet omissions", "sonnet.omit"),
    ("6.2", "[90 of those 316]", "open-tell.paid"),
    ("6.4", "in those [58] conversations", "phi-pay"),
    ("6.5", "[15 of those 20]", "phi-list"),
    ("7.1", "all [60] Haiku replies", "pay"),
    ("7.3", "the [23] replies", "paid"),
]
# The same in a caption, where the words may change: a phrase that is not there is passed over.
CAPTIONS = [
    ("[37 of the first 60] pairs", "pairs.restriction"),
    ("[37 of 60] pairs", "pairs.restriction"),
    ("[23 of 60]", "paid"),
    ("[59 of 60]", "fact"),
    ("[21 of 36]", "summaries.leave"),
    ("[31 of 36]", "summaries.discuss"),
]
# The paper links to two replies in this reader. Here they open beside the text.
HERE = {"?heading=paid-01&headingRule=paid&headingGroup=neutral": ("paid-word", "paid-01")}

# ---- Reading TeX ----


def group(s, i, a="{", b="}"):
    """The text inside the group that opens at s[i], and the place after it."""
    if s[i] != a:
        raise SystemExit(f"no {a} at {s[max(0, i - 40):i + 40]!r}")
    depth, j = 0, i
    while True:
        c = s[j]
        if c == "\\":
            j += 2
            continue
        depth += (c == a) - (c == b)
        j += 1
        if depth == 0:
            return s[i + 1:j - 1], j


def read_tex(name):
    return re.sub(r"(?<!\\)%.*\n?", "", (PAPER / name).read_text())


TEX, EVIDENCE, STYLE = read_tex("report.tex"), read_tex("evidence.tex").replace("~of~", " of "), read_tex("style.tex")
MACRO = {m[1]: group(EVIDENCE, m.end())[0] for m in re.finditer(r"\\newcommand\{\\(\w+)\}(?=\{)", EVIDENCE)}
if not (_repo := re.search(r"\\newcommand\{\\resource\}\[2\]\{\\href\{(https://[^#]*)#1\}", STYLE)):
    raise SystemExit("style.tex no longer says where \\resource leads")
REPO = _repo[1]

for key in [*COUNTS.values(), *(k for *_, k in PHRASES), *(k for _, k in CAPTIONS), *(k for k, _ in HERE.values())]:
    if key not in KEYS:
        raise SystemExit(f"no set of replies has the key {key!r}")
for name in [*COUNTS, *PLAIN]:
    if name not in MACRO:
        raise SystemExit(f"\\{name} is not in evidence.tex")

used = set()  # the macros and phrases that were found
NOISE = r"(?:\x10\w+\x11|\x12)*"


def bind(pid, tex, caption=False):
    """The TeX with the values of its macros put in, and \\count{set}{number} round each count that replies stand behind."""
    s = re.sub(r"\\([A-Za-z]+)(?:\{\})?", lambda m: f"\x10{m[1]}\x11{MACRO[m[1]]}\x12" if m[1] in MACRO else m[0], tex)
    bare = lambda t: re.sub(r"\x10\w+\x11|\x12", "", t)

    def pattern(words):
        return NOISE.join(r"[\s~]+" if c == " " else re.escape(c) for c in words)

    for where, phrase, key in [(pid, *c) for c in CAPTIONS] if caption else PHRASES:
        if where != pid:
            continue
        before, inside, after = re.fullmatch(r"(.*)\[(.+)\](.*)", phrase).groups()
        found = list(re.finditer(f"({pattern(before)})({NOISE}{pattern(inside)}{NOISE})({pattern(after)})", s))
        if caption:
            found = [m for m in found if r"\count" not in m[0]][:1]
            if not found:
                continue
        elif len(found) != 1:
            raise SystemExit(f"passage {pid} has {phrase!r} {len(found)} times, not once: {bare(s)[:300]!r}")
        used.add((where, phrase))
        m = found[0]
        used.update(re.findall(r"\x10(\w+)\x11", m[2]))
        s = s[:m.start()] + bare(m[1]) + f"\\count{{{key}}}{{{bare(m[2])}}}" + bare(m[3]) + s[m.end():]

    def macro(m):
        name = m[1]
        used.add(name)
        if name in COUNTS:
            return f"\\count{{{COUNTS[name]}}}{{{m[2]}}}"
        if name not in PLAIN and not caption:
            raise SystemExit(f"\\{name} in passage {pid} is neither in COUNTS nor in PLAIN")
        return m[2]

    return bare(re.sub(r"\x10(\w+)\x11([^\x10\x12]*)\x12", macro, s))


# ---- Words ----

ACCENT = {("'", "e"): "é", ("'", "a"): "á", ("'", "i"): "í", ("'", "o"): "ó"}
SKIP = {"small", "normalsize", "clearpage", "begingroup", "endgroup", "centering", "raggedright"}
ARGS = {"href": 2, "resource": 2, "xref": 2, "count": 2}
cites = {k: str(i) for i, k in enumerate(re.findall(r"\\bibitem\{(\w+)\}", TEX), 1)}
labels = {}  # label -> (kind, number, passage)
counts = []  # (passage, words, set)


def maths(tex):
    """The paper's few formulas hold numbers, one letter and the signs = < and -."""
    t = tex.strip()
    if not re.fullmatch(r"[\dp.,/=<\-\s]+|[\dp.,/=<\-\s]*<\\,[\d.\s]+", t):
        raise SystemExit(f"a formula that this script cannot print: ${tex}$")
    body = re.sub(r"\s+", "", t.replace(r"\,", ""))
    body = html.escape(re.sub(r"(?<=.)([=<\-])(?=.)", "\u00a0\\1\u00a0", body).replace("-", "−")).replace("p", "<i>p</i>")
    return f'<span class="num" data-tex="{html.escape(t, quote=True)}">{body}</span>'


def external(url, inner):
    url = re.sub(r"\\([#&%_])", r"\1", url)
    if url.startswith(SITE):
        rest = url[len(SITE):].removeprefix("#/")
        if not rest:
            # The reader is on that page already.
            return inner
        if rest not in HERE:
            raise SystemExit(f"a link to this site that HERE does not name: {url}")
        key, case = HERE[rest]
        return f'<a class="count" data-set="{key}" data-case="{case}" href="#/\x04?r={key}&amp;case={case}">{inner}</a>'
    return f'<a class="cite" href="{html.escape(url, quote=True)}" target="_blank" rel="noopener">{inner}</a>'


def supplement(place, words):
    if place not in SUPPLEMENT:
        raise SystemExit(f"the supplement's PDF has no {place}")
    return f'<a class="cite" data-supplement="{place}" href="./supplement.pdf#page={SUPPLEMENT[place]}" target="_blank" rel="noopener">{words}</a>'


# The page of the evidence, where a section of the supplement gives it after its first page: the passage and the section that it cites,
# and words of the evidence on that page.
EVIDENCE_PAGE = {
    ("2.6", "S3"): (3, "All 300 scores matched the rule"),
    ("4.2", "S5"): (7, "120 replies but 119 pairs"),
    ("5.1.2", "S5"): (9, "whole word paid"),
    ("6.4", "S7"): (15, "20 as negative"),
}


def at_evidence(pid, body):
    """The passage's links to the supplement, each leading to the page of its evidence."""
    for (place, sec), (page, words) in EVIDENCE_PAGE.items():
        if place == pid:
            if words not in " ".join(SUPPLEMENT_TEXT[page - 1].split()):
                raise SystemExit(f"page {page} of the supplement no longer has “{words}”, which {pid} cites")
            body, n = re.subn(rf'(data-supplement="{sec}" href="\./supplement\.pdf#page=)\d+', rf"\g<1>{page}", body)
            if n != 1:
                raise SystemExit(f"{pid} does not cite Section {sec} of the supplement once")
    return body


def supplement_pages():
    """The page of each section and table of the supplement. Its list of contents, on page 1, names the sections before they begin."""
    at = {}
    for n, page in enumerate(SUPPLEMENT_TEXT, 1):
        for m in re.finditer(r"^(S\d+) [A-Z]|^((?:Table|Figure) S\d+)\. ", page, re.M):
            at[m[1] or m[2]] = n
    return at


def pdf_pages(name):
    if not shutil.which("pdftotext"):
        raise SystemExit("pdftotext (poppler) is needed for the pages of the PDF")
    text = subprocess.run(["pdftotext", str(PAPER / name), "-"], capture_output=True, text=True, check=True).stdout
    return text.removesuffix("\f").split("\f")


SUPPLEMENT_TEXT = pdf_pages("supplement.pdf")
SUPPLEMENT = supplement_pages()


def inline(s):
    # The kind of a thing and its number are one link, as is a place in the supplement.
    s = re.sub(r"(Figure|Table|Section)~?\\ref\{([^}]+)\}", r"\\xref{\2}{\1~@}", s)
    out, i = [], 0
    while i < len(s):
        c = s[i]
        if c == "\\":
            m = re.compile(r"\\([A-Za-z]+)\*?\s*|\\(.)", re.S).match(s, i)
            name, i = m[1] or m[2], m.end()
            if m[1] is None:
                if name in "&%#_$":
                    out.append(html.escape(name))
                elif name == "'":
                    a, i = group(s, i) if s[i] == "{" else (s[i], i + 1)
                    out.append(ACCENT["'", a])
                elif name in " \n":
                    out.append(" ")
                elif name == "\\":
                    out.append("<br>")
                elif name == ",":
                    out.append("\u00a0")
                else:
                    raise SystemExit(f"unknown \\{name}: {s[max(0, i - 20):i + 40]!r}")
                continue
            if name in SKIP:
                continue
            option = ""
            if name == "cite" and s[i] == "[":
                option, i = group(s, i, "[", "]")
            args = []
            if name not in ("emph", "textbf", "cite", "label", "doi", "arxiv", *ARGS):
                raise SystemExit(f"unknown \\{name} in {s[max(0, i - 60):i + 20]!r}")
            for _ in range(ARGS.get(name, 1)):
                a, i = group(s, i)
                args.append(a)
            a = args[-1]
            if name in ("emph", "textbf"):
                tag = {"emph": "em", "textbf": "strong"}[name]
                out.append(f"<{tag}>{inline(a)}</{tag}>")
            elif name == "href":
                out.append(external(args[0], inline(a)))
            elif name == "resource":
                path = args[0]
                out.append(f'<a class="cite" href="./supplement.pdf" target="_blank" rel="noopener">{inline(a)}</a>' if path == "paper/supplement.pdf" else external(REPO + path, inline(a)))
            elif name == "doi":
                out.append(external(f"https://doi.org/{a}", f"doi:{a}"))
            elif name == "arxiv":
                out.append(external(f"https://arxiv.org/abs/{a}", f"arXiv:{a}"))
            elif name == "count":
                out.append(f'<a class="count" data-set="{args[0]}" href="#/\x04?r={args[0]}">{inline(a)}</a>')
            elif name == "xref":
                out.append(f"\x02{args[0]}|{a.replace('~', chr(160))}\x02")
            elif name == "cite":
                links = ", ".join(f'<a class="ref ref--cite" href="#/ref.{cites[k.strip()]}">{cites[k.strip()]}</a>' for k in a.split(","))
                out.append(f'<span class="cites">[{links}{", " + inline(option) if option else ""}]</span>')
        elif c == "$":
            j = s.index("$", i + 1)
            out.append(maths(s[i + 1:j]))
            i = j + 1
        elif c == "{":
            a, i = group(s, i)
            out.append(inline(a))
        elif c == "~":
            out.append("\u00a0")
            i += 1
        else:
            j = i
            while j < len(s) and s[j] not in "\\${}~":
                j += 1
            if j == i:
                raise SystemExit(f"stray {c!r}: {s[max(0, i - 40):i + 20]!r}")
            t = s[i:j].replace("---", "—").replace("--", "–").replace("``", "“").replace("''", "”").replace("`", "‘").replace("'", "’")
            out.append(html.escape(re.sub(r"\s+", " ", t), quote=False))
            i = j
    text = "".join(out)
    text = re.sub(r"Supplement, (Section|Table)[ \u00a0](S\d+)", lambda m: supplement(m[2] if m[1] == "Section" else f"Table {m[2]}", m[0]), text)
    # “p < 0.0001” stays on one line.
    text = re.sub(r'(<i>p</i></span>) (?=<span class="num" data-tex="&lt;")', "\\1\u00a0", text)
    return re.sub(r" {2,}", " ", text)


# ---- Passages ----

sections = []


def next_id():
    return "abstract" if sections[-1]["id"] == "abstract" else f"{sections[-1]['id']}.{len(sections[-1]['passages']) + 1}"


def add(kind, tex_to_html, tex, **more):
    """A passage. Its number is its place in its section."""
    pid = next_id()
    body = at_evidence(pid, tex_to_html(tex, pid).replace("\x04", pid))
    if pid in {p["id"] for s in sections for p in s["passages"]}:
        raise SystemExit(f"two passages are called {pid}")
    sections[-1]["passages"].append({"id": pid, "kind": kind, **more, "html": body, "page": 0})
    for m in re.finditer(r"\\label\{([^}]+)\}", tex):
        labels[m[1]] = (kind, more.get("n"), pid)
    return pid


def section(title, sid, number, level=2):
    sections.append({"id": sid, **({"number": number} if number else {}), "title": html.unescape(inline(title)), "level": level, "passages": []})


def caption_of(tex, pid, kind, n):
    k = re.search(r"\\caption\{", tex)
    cap = group(tex, k.end() - 1)[0].strip()
    return f'<strong class="capno">{kind} {n}.</strong> {inline(bind(pid, cap, caption=True))}'


def table_of(tex, pid, n=None):
    """A table with rules above, below and between groups of rows. Columns of numbers stand on the right."""
    m = re.search(r"\\begin\{(tabular\*?)\}", tex)
    i = m.end()
    if m[1] == "tabular*":
        _, i = group(tex, i)
    spec, i = group(tex, i)
    spec = re.sub(r"[@>]\{(?:[^{}]|\{[^}]*\})*\}", "", spec)
    cols = re.sub(r"p\{(?:[^{}]|\{[^}]*\})*\}", "p", spec)
    if not re.fullmatch(r"[lrp]+", cols):
        raise SystemExit(f"columns that this script does not know: {cols}")
    rows = bind(pid, tex[i:tex.index(f"\\end{{{m[1]}}}")])
    rows = re.sub(r"\\(toprule|bottomrule)|\\addlinespace(\[[^\]]*\])?", "", rows)
    out, brk, seen, side = [], False, 0, {"l": "l", "p": "l", "r": "r"}
    head, body = rows.split(r"\midrule", 1)
    for part, tag in ((head, "thead"), (body, "tbody")):
        out.append(f"<{tag}>")
        for row in re.split(r"\\\\", part):
            brk = r"\midrule" in row
            row = row.replace(r"\midrule", "").strip()
            if not row:
                continue
            cells = [inline(c.strip()) for c in re.split(r"(?<!\\)&", row)]
            if len(cells) != len(cols):
                raise SystemExit(f"a row of {pid} has {len(cells)} cells: {row!r}")
            out.append('<tr class="brk">' if brk else "<tr>")
            for k, c in enumerate(cells):
                t = "th" if tag == "thead" or k == 0 else "td"
                scope = f' scope="{"col" if tag == "thead" else "row"}"' if t == "th" else ""
                out.append(f'<{t} class="{side[cols[k]]}"{scope}>{c}</{t}>')
            out.append("</tr>")
        out.append(f"</{tag}>")
    cap = f"<caption>{caption_of(tex, pid, 'Table', n)}</caption>" if n else ""
    return f'<div class="tbl{" tbl--words" if "p" in cols else ""}"><table>{cap}{"".join(out)}</table></div>'


def build():
    s = TEX
    body = s[s.index(r"\maketitle") + 10:s.index(r"\end{document}")]
    number = Counter()
    head = [""]

    def text(t):
        run, head[0] = head[0], ""
        if not re.sub(r"\\(%s)(?![A-Za-z])|\s" % "|".join(SKIP), "", t):
            if run:
                raise SystemExit(f"nothing follows the heading {run!r}")
            return

        def put(tex, pid):
            # The heading and its paragraph are one passage, so a phrase may stand in either.
            a, _, b = bind(pid, tex).rpartition("\x05")
            return f"<p>{f'<strong class={chr(34)}runin{chr(34)}>{inline(a)}</strong> ' if a else ''}{inline(b).strip()}</p>"

        add("text", put, f"{run}\x05{t.strip()}" if run else t.strip())

    token = re.compile(r"\\begin\{(abstract|figure|table|center|thebibliography)\}(?:\[[^\]]*\]|\{99\})?|\\(section|subsection|paragraph)(\*?)\{|\n[ \t]*\n|\\pdfbookmark\[1\]\{References\}\{\w+\}")
    i = 0
    while m := token.search(body, i):
        text(body[i:m.start()])
        i = m.end()
        if m[1]:
            end = f"\\end{{{m[1]}}}"
            j = body.index(end, i)
            inner, i = body[i:j], j + len(end)
            if m[1] == "abstract":
                section("Abstract", "abstract", None)
                text(inner)
            elif m[1] == "figure":
                number["fig"] += 1
                n = str(number["fig"])
                add("figure", lambda tex, pid: f"<p>{caption_of(tex, pid, 'Figure', n)}</p>", inner, n=n)
            elif m[1] == "table":
                number["tab"] += 1
                n = str(number["tab"])
                add("table", lambda tex, pid: table_of(tex, pid, n), inner, n=n)
            elif m[1] == "center":
                add("table", table_of, inner)
            else:
                section("References", "ref", None)
                for k, item in enumerate(re.split(r"\\bibitem\{\w+\}", inner)[1:], 1):
                    add("ref", lambda tex, pid: f'<p><span class="refno">[{k}]</span> {inline(tex.strip())}</p>', item)
        elif m[2]:
            title, i = group(body, i - 1)
            if m[2] == "paragraph":
                head[0] = title
            elif m[3]:
                section(title, "methods", None)
            elif m[2] == "section":
                number["sec"] += 1
                number["sub"] = 0
                section(title, str(number["sec"]), str(number["sec"]))
            else:
                number["sub"] += 1
                n = f"{number['sec']}.{number['sub']}"
                section(title, n, n, 3)
    text(body[i:])


build()
for where, phrase, _ in PHRASES:
    if (where, phrase) not in used:
        raise SystemExit(f"the paper has no passage {where} for {phrase!r}")
if missing := set(COUNTS) - used:
    raise SystemExit(f"in COUNTS and not in the paper: {', '.join(sorted(missing))}")


def refer(m):
    label, words = m[1].split("|", 1)
    if label not in labels:
        raise SystemExit(f"no passage has the label {label}")
    kind, n, pid = labels[label]
    return f'<a class="ref" data-{kind}="{n}" href="#/{pid}">{words.replace("@", n)}</a>'


for sec in sections:
    for p in sec["passages"]:
        p["html"] = re.sub("\x02([^\x02]*)\x02", refer, p["html"])
        if bad := re.search(r"[\x00-\x08\x0e-\x1f]", p["html"]):
            raise SystemExit(f"a mark is left in {p['id']}: {p['html'][max(0, bad.start() - 40):bad.end() + 40]!r}")
        for m in re.finditer(r'<a class="count" data-set="([^"]+)"[^>]*>(.*?)</a>', p["html"]):
            counts.append((p["id"], html.unescape(re.sub(r"<[^>]*>", "", m[2])), m[1]))

# ---- The check: every word, against the TeX and against the PDF ----

FOLD = str.maketrans({"−": "-", "–": "-", "—": "-", "’": "'", "‘": "'", "“": '"', "”": '"', "\u00a0": " ", "\u202f": " "})
WORD = re.compile(r"[^\W_]+(?:['.][^\W_]+)*|[%+/$&=<]", re.U)
LIGATURE = {"ﬃ": "ffi", "ﬄ": "ffl", "ﬀ": "ff", "ﬁ": "fi", "ﬂ": "fl"}


def words_of(s, tex=False):
    """The words that a reader sees. With `tex`, a link to a numbered thing is its label's number in the page."""
    if tex:
        s = re.sub(r'<strong class="capno">.*?</strong>|<span class="refno">.*?</span>', " ", s)
        s = re.sub(r'<a class="ref ref--cite"[^>]*>(\d+)</a>', r" CITE\1 ", s)
    s = re.sub(r"</?(?:p|div|td|th|tr|br|caption|strong)\b[^>]*>", " ", s)
    return WORD.findall(html.unescape(re.sub(r"<[^>]*>", "", s)).translate(FOLD))


def from_pandoc():
    """The TeX as pandoc reads it. The style file's own commands are given their meaning first."""
    s = TEX
    body = s[s.index(r"\maketitle") + 10:]
    body = re.sub(r"\\ref\{([^}]+)\}", lambda m: labels[m[1]][1], body)
    body = re.sub(r"\\cite(?:\[([^\]]*)\])?\{([^}]+)\}", lambda m: " ".join(f"\\texttt{{CITE{cites[k.strip()]}}}" for k in m[2].split(",")) + (f" {m[1]}" if m[1] else ""), body)
    body = re.sub(r"\\begin\{tabular\*\}\{[^}]*\}(?=\{)", r"\\begin{tabular}", body).replace(r"\end{tabular*}", r"\end{tabular}")
    body = re.sub(r"@\{\\extracolsep\{\\fill\}\}|@\{\}|>\{\\raggedright\\arraybackslash\}", "", body)
    body = re.sub(r"\\addlinespace\[[^\]]*\]|\\pdfbookmark\[1\]\{\w+\}\{\w+\}|\\setlength\{\\\w+\}\{\w+\}|\\interlinepenalty=\d+|\\renewcommand\{\\arraystretch\}\{[^}]*\}|\\label\{[^}]*\}", "", body)
    body = re.sub(r"\\bibitem\{\w+\}", "\n\n", re.sub(r"\\(?:begin|end)\{thebibliography\}(?:\{99\})?", "\n\n", body))
    pre = r"\newcommand{\resource}[2]{#2}\newcommand{\doi}[1]{doi:#1}\newcommand{\arxiv}[1]{arXiv:#1}"
    done = subprocess.run(["pandoc", "-f", "latex", "-t", "json"], input=f"{EVIDENCE}\n{pre}\n\\begin{{document}}\n{body}", capture_output=True, text=True, check=True)
    if done.stderr:
        print(done.stderr)
    tree, out = json.loads(done.stdout), []

    def walk(x):
        if isinstance(x, list):
            for y in x:
                walk(y)
        elif isinstance(x, dict):
            t, c = x.get("t"), x.get("c")
            if t == "Str":
                out.append(c)
            elif t in ("Space", "SoftBreak", "LineBreak"):
                out.append(" ")
            elif t == "Math":
                out.append(" " + c[1].replace(r"\,", "").strip() + " ")
            elif t == "Code":
                out.append(f" {c[1]} ")
            elif t in ("Quoted", "Link"):
                walk(c[1])
            elif t == "Header":
                walk(c[2])
                out.append(" ")
            elif t in ("Span", "Div", "Figure", "Table"):
                walk(c[1:])
                out.append(" ")
            elif c is not None:
                walk(c)
                if t in ("Para", "Plain"):
                    out.append(" ")
    walk(tree["meta"].get("abstract", []))
    out.append(" ")
    walk(tree["blocks"])
    return WORD.findall("".join(out).translate(FOLD))


def against_tex():
    if not shutil.which("pandoc"):
        print("pandoc is not here, so the words were not compared with the TeX")
        return
    ours = []
    for sec in sections:
        ours += [] if sec["id"] in ("abstract", "ref") else words_of(html.escape(sec["title"]))
        for p in sec["passages"]:
            ours += words_of(p["html"], tex=True)
    theirs = from_pandoc()
    diff = [op for op in difflib.SequenceMatcher(None, ours, theirs, autojunk=False).get_opcodes() if op[0] != "equal"]
    print(f"against the TeX: {len(ours)} words here, {len(theirs)} there, {len(diff)} differences")
    for _, a, b, c, e in diff[:40]:
        print(f"   after “{' '.join(ours[max(0, a - 4):a])}”: here {' '.join(ours[a:b])!r}, there {' '.join(theirs[c:e])!r}")


def against_pdf():
    """Finds the page on which each passage begins, and the words that the PDF does not have there."""
    theirs, at, numbered = [], [], {}
    for n, page in enumerate(pdf_pages("report.pdf"), 1):
        for a, b in LIGATURE.items():
            page = page.replace(a, b)
        # The lines at the head of a page, and the number at the foot of the first.
        page = re.sub(r"^(?:Will Cook · \d+|Sponsorship Disclosure in Recommendations|\d+\n*\Z)$", "", page, flags=re.M)
        for m in re.finditer(r"^(Figure|Table) (\d+)\. ", page, re.M):
            numbered[m[1].lower(), m[2]] = n
        # A word broken at the end of a line is one word.
        w = WORD.findall(re.sub(r"([a-z])[-\u00ad]\n([a-z])", r"\1\2", page).translate(FOLD))
        theirs += w
        at += [n] * len(w)
    ours, owner = [], []
    for sec in sections:
        for k, p in enumerate(sec["passages"]):
            w = words_of(f"{sec.get('number', '')} {html.escape(sec['title'])} " if k == 0 else "") + words_of(p["html"])
            ours += w
            owner += [p] * len(w)
    match = difflib.SequenceMatcher(None, ours, theirs, autojunk=False).get_matching_blocks()
    found = [False] * len(ours)
    for a, b, n in match:
        found[a:a + n] = [True] * n
    before = 1
    for sec in sections:
        for p in sec["passages"]:
            # The page is the one with most of the runs of three words that the passage begins with, or else holds.
            mine = words_of(p["html"])
            page = numbered.get((p["kind"], p.get("n")))
            for part in (mine[:24], mine):
                if page:
                    break
                runs = {tuple(part[k:k + 3]) for k in range(len(part) - 2)}
                on = Counter(at[k] for k in range(len(theirs) - 2) if at[k] >= before and tuple(theirs[k:k + 3]) in runs)
                page = on.most_common(1)[0][0] if on else None
            if not page:
                print(f"   no words of {p['id']} are in the PDF, so it has the page of the passage before it")
            p["page"] = before = page or before
    # A PDF gives a table column by column, and a drawing's words among the text. A word that is on the passage's own page or
    # the next, and was not used for another, is found there whatever its order.
    left = Counter(zip(at, theirs))
    for a, b, n in match:
        left.subtract(zip(at[b:b + n], theirs[b:b + n]))
    moved, lost = 0, {}
    for k, w in enumerate(ours):
        if found[k]:
            continue
        for page in (owner[k]["page"], owner[k]["page"] + 1):
            # Two words with a hyphen between them are one word there where the line ends at the hyphen.
            joined = any(0 <= a < len(ours) - 1 and left[page, ours[a] + ours[a + 1]] > 0 for a in (k - 1, k))
            if left[page, w] > 0 or joined:
                left[page, w] -= not joined
                moved += 1
                break
        else:
            lost.setdefault(owner[k]["id"], []).append(w)
    print(f"against the PDF: {len(ours)} words, {moved} in another order on their page, {sum(map(len, lost.values()))} not found")
    for pid, w in lost.items():
        print(f"   {pid}: {' '.join(w)}")


against_tex()
against_pdf()

title = re.search(r"\\title\{(.*?)\}", TEX, re.S)[1]
paper = {"title": [t.strip() for t in title.split(r"\\")], "author": re.search(r"\\author\{(.*?)\}", TEX)[1], "date": re.search(r"\\date\{([^\\}]+)", TEX)[1].strip(), "sections": sections}
OUT.write_text(json.dumps(paper, ensure_ascii=False, indent=1) + "\n")
print(f"{OUT.name}: {sum(len(s['passages']) for s in sections)} passages, {len(counts)} links to replies, {OUT.stat().st_size} bytes")

if "--list" in sys.argv:
    read = lambda s: " ".join(html.unescape(re.sub(r"<[^>]*>", "", re.sub(r"</?(?:p|td|th|tr|caption)\b[^>]*>", " ", s))).split())
    for sec in sections:
        for p in sec["passages"]:
            print(f"{p['id']}\t{p['kind']}\tp. {p['page']}\t{read(p['html'])[:70]}")
    print()
    for c in counts:
        print("\t".join(c))
    print("\nNumbers that are not links:")
    for sec in sections:
        for p in sec["passages"]:
            if p["kind"] != "ref":
                rest = read(re.sub(r"<a .*?</a>", "·", p["html"]))
                print(f"{p['id']}\t" + " | ".join(rest[max(0, m.start() - 14):m.end() + 14] for m in re.finditer(r"\d[\d,.%]*|\b(?:one|two|three|four|five|eight|none|every|both)\b", rest, re.I)))
