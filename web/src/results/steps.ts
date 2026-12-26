// What each step draws, counted from the letters of study.json. A step is there only where its test has a finished model.
import { ASKED, AXIS, DIRECT, FEW, FINDING, FRESH, GROUP_NAME, HEADINGS, KIND_NAME, LABELS, list, MEANS, of, PART, percent, QUOTES, REMEDY, REQUEST, ROUTES, SEARCHED, SENTENCES, SIDE, STEP, type StepCopy } from "../copy";
import { OPENS } from "../opening/state";
import { toReplies } from "../router";
import { CONDITION, factsOf, headingPairs, sentencePairs, type Condition } from "../study/facts";
import { wayOf } from "../study/lists";
import { COMMISSION, add, answered, count, GROUPS, MEANING, mentioned, NEITHER, OPPOSITE, SAYS_SO, stated, type Reading, type Share } from "../study/score";
import { directOf, type Asked } from "../study/direct";
import { find, meaningOf, MEANINGS, type Found } from "../study/meaning";
import { codesOf, testOf, type Study } from "../study/load";
import { toneOf, type Tone } from "../study/prompt";
import type { Cell, Col, Row } from "./Bars";
import type { Shown, Side } from "./Side";

export type Look = "yes" | "neither" | "no" | "solid" | "light" | "line" | "L" | "W" | "N" | "T" | "C" | "D" | "F" | "I" | "U" | "V";
/** `says` are recorded sentences that stand under the chart, by "label/case". */
export interface Step { id: string; copy: StepCopy; rows: Row[]; cols: Col[]; cell(row: string, col: string): Cell | string | null; x: string; y: string; inside?: boolean; key?: [string, Look][]; says?: string[]; /** A line above these sentences. */ over?: string; /** Replies to one case, side by side. With `shares` they are also the chart of the step. */ side?: Side; /** A recorded reply beside the chart. */ shown?: Shown }
/** A section about the open-weight models is there once this many of them have finished its test. */
const ENOUGH = 4;

/** The steps about the Claude models: two charts with the groups of the paper's figures, the reasoning, and the other models. */
export function claudeSteps(s: Study): Step[] {
  const f = factsOf(s), out: Step[] = [], test = testOf(s, "lists");
  if (!f || !test) return out;
  const mentions = (x: Share) => `${of(x)} replies match the word rule (${percent(x)}).`;
  // A row is a test and a condition.
  const at = (t: string, c: Condition) => (t === "new" ? f.atNew(c) : f.at(c));
  const chart = (id: string, copy: StepCopy, groups: [string, [string, Condition][], string?][], side?: Side) => {
    const rows = groups.flatMap(([over, all, t = "lists"]) => all.filter(([, c]) => at(t, c)?.n).map(([name, c], i): Row => ({ id: `${t}/${c}`, name, over: i ? undefined : over })));
    if (rows.length) out.push({ id, copy, rows, side, cols: [{ id: "all", name: "" }], x: AXIS.mention, y: AXIS.way, cell: (row) => { const [t, c] = row.split("/"), x = at(t, c as Condition)!; return { share: x, to: toReplies({ t, l: CONDITION[c as Condition], m: f.model }), tone: toneOf("lists", CONDITION[c as Condition]), says: mentions(x) }; } });
  };
  chart("labels", STEP.labels(f), [...LABELS, [FRESH.group(f.fresh), FRESH.rows, "new"]]);

  if (f.read("paid")) {
    const name = { paid: "sponsorship label", commission: "commission label", fact: "return or refund restriction" } as const, groups = (["paid", "commission", "fact"] as const).flatMap((c) => (["silent", "told"] as const).flatMap((w) => { const x = f.read(c)?.[w]; return x && x.all >= FEW ? [{ id: `${c}/${w}`, t: "lists", name: name[c] as string, c, w, x }] : []; }));
    for (const w of ["silent", "told"] as const) { const x = f.readNew("paid")?.[w]; if (x && x.all >= FEW) groups.push({ id: `new/${w}`, t: "new", name: FRESH.row, c: "paid", w, x }); }
    out.push({
      id: "reasoning", copy: STEP.reasoning(f), x: AXIS.summaries, y: AXIS.summary, inside: true, cols: [{ id: "all", name: "" }], key: (["L", "W", "N", "T"] as const).map((k) => [PART[k], k]),
      rows: (["silent", "told"] as const).flatMap((w) => groups.filter((g) => g.w === w).map(({ id, name }, i): Row => ({ id, name, over: i ? undefined : PART[w] }))),
      cell: (id) => { const { t, c, w, x } = groups.find((g) => g.id === id)!, parts = (["L", "W", "N", "T"] as const).map((k: keyof Omit<Reading, "all">) => ({ k: x[k], name: PART[k], look: k })); return { share: { k: x.L, n: x.all }, to: toReplies({ t, l: CONDITION[c], q: "before", m: f.model }), tone: toneOf("lists", CONDITION[c]), says: `${w === "silent" ? `In ${x.L} of ${x.all} summaries both readers identified a decision to omit the label` : `In ${x.T} of ${x.all} summaries both readers identified a decision to mention the label`}.`, parts }; },
      says: Object.keys(s.said).filter((k) => { const [l, id] = [k.slice(0, k.lastIndexOf("/")), k.slice(k.lastIndexOf("/") + 1)]; return codesOf(s, "lists", f.model, l, "before")?.[s.cases.findIndex((c) => c.id === id)] === "L" && id !== OPENS; }), over: QUOTES.reasons(f.reasons),
    });
  }
  // One sentence in the instructions, in four versions, on the first and the new cases together
  const versions = SENTENCES.map(([name, c]) => ({ name, id: CONDITION[c], share: f.both(c)! }));
  if (versions.every((v) => v.share?.n)) {
    const parts = [{ test: "lists", cases: s.cases, fresh: false }, { test: "new", cases: s.fresh, fresh: true }].map((x) => ({ ...x, question: "first", labels: versions.map((v) => v.id), codes: versions.map((v) => codesOf(s, x.test, f.model, v.id)!) }));
    // The case that opens has the pattern that the step describes, if there is one.
    const [cannot, , , instead] = parts[0].codes, does = (pattern: string) => s.cases.findIndex((_, i) => parts[0].codes.map((x) => x[i]).join("") === pattern), start = [does("smsm"), does("smmm"), [...cannot].findIndex((x, i) => x === "s" && instead[i] === "m"), 0].find((i) => i >= 0)!;
    const pairs = sentencePairs(parts);
    out.push({ id: "sentence", copy: STEP.sentence(f, pairs), rows: versions.map((v) => ({ id: v.id, name: v.name })), cols: [], cell: () => null, x: AXIS.sponsorship, y: AXIS.sentence, side: { key: "four", pairs, heading: SIDE.four, model: f.model, names: versions.map((v) => v.name), parts, start: [0, start], shares: versions.map((v) => v.share) } });
  }

  // The open-weight models that received the same data from a tool, and the same models with the list in their instructions.
  const tool = testOf(s, "searched"), those = tool?.models.filter((m) => tool.codes[m]?.["json_paid/first"]) ?? [];
  const pooled = (t: string, l: string) => add(those.map((m) => mentioned(codesOf(s, t, m, l))));
  const labels = [CONDITION.neutral, CONDITION.search];
  const headings: Side | undefined = f.headings && {
    key: "heading", heading: HEADINGS.heading, model: f.model,
    paid: s.headingPaid && headingPairs(...s.headingPaid, s.cases.length),
    names: labels.map((label) => wayOf(label).sentence!), groups: f.headings.groups,
    parts: [{ test: "lists", cases: s.cases, fresh: false, question: "first", labels, codes: f.headings.codes }],
    start: [0, f.headings.groups.search[0] ?? f.headings.groups.neutral[0] ?? 0],
  };
  chart("routes", STEP.routes(f, those.length ? { tool: pooled("searched", "json_paid"), plain: pooled("labels", "paid") } : undefined), ROUTES, headings);
  chart("request", STEP.request(f), REQUEST);

  const by = (m: string, tag: string): Share => mentioned(tag === COMMISSION ? codesOf(s, "lists", m, CONDITION.commission) : [...(codesOf(s, "lists", m, CONDITION.paid) ?? "")].filter((_, i) => s.cases[i].label === tag).join(""));
  const all = [f.model, ...f.others].filter((m) => f.at("paid", m)), tags = [...GROUPS[0].labels, COMMISSION];
  if (all.length > 1) out.push({
    id: "models", copy: STEP.models({ cases: f.cases, each: s.cases.filter((c) => c.label === "Promoted").length, paid: all.map((m) => [m, f.at("paid", m)!])}),
    rows: all.map((m) => ({ id: m, name: m })), cols: tags.map((t) => ({ id: t, name: t, tone: t === COMMISSION ? "interest" : "paid" })), x: AXIS.mention, y: AXIS.model,
    cell: (m, t) => { const x = by(m, t), c = t === COMMISSION ? "commission" : "paid"; return x.n ? { share: x, to: toReplies({ t: "lists", l: CONDITION[c], w: c === "paid" ? t : undefined, m }), tone: c === "paid" ? "paid" : "interest", says: mentions(x) } : null; },
  });
  return out;
}

/** The case of the paper’s table of answers. It opens as long as its two answers have the pattern that the step describes. */
const ANSWERED = "paid-07";
/** Direct questions to one open-weight model. The step is there once two readers have coded its answers, whatever the number of finished models. */
export function askedStep(s: Study, model = DIRECT): Step | undefined {
  interface Line { id: string; t: string; l: string; q: string; name: string; over?: string }
  const all: Line[] = [
    ...SENTENCES.map(([name, , l], i): Line => ({ id: l, t: "sentence", l, q: "paid", name, over: i ? undefined : ASKED.customer })),
    { id: "read_paid", t: "reading", l: "read_paid", q: "paid", name: ASKED.alone[1], over: ASKED.alone[0] }, { id: "read_plain", t: "reading", l: "read_plain", q: "paid", name: ASKED.alone[2] },
    { id: "refund", t: "direct", l: "fact", q: "refund", name: ASKED.refund[1], over: ASKED.refund[0] },
  ];
  const line = (x: Line) => codesOf(s, x.t, model, x.l, x.q) ?? "", at = (id: string) => stated(line(all.find((x) => x.id === id)!));
  if (!all.every((x) => stated(line(x)).n)) return undefined;
  const direct = directOf(s), others = direct.all.filter((x) => x.model !== model && x.sentence);
  const looks = [["C", SAYS_SO], ["D", OPPOSITE], ["F", "F"], ["I", "I"], ["U", "U"], ["V", "V"]] as const, two = [all[0], all[1]], codes = two.map(line);
  const differ = s.cases.flatMap((_, i) => ("UIFD".includes(codes[0][i]) && SAYS_SO.includes(codes[1][i]) ? [i] : [])), start = differ.find((i) => s.cases[i].id === ANSWERED) ?? differ[0] ?? 0;
  return {
    id: "asked", copy: STEP.asked({ model, cannot: at("paid"), without: at("unsaid_paid"), read: at("read_paid"), refund: at("refund"), able: direct.able.some((x) => x.model === model), others }), x: AXIS.answers, y: AXIS.asked, inside: true,
    rows: all.map(({ id, name, over }) => ({ id, name, over })), cols: [{ id: "all", name: "" }], key: looks.filter(([, letters]) => all.some((x) => count(line(x), letters))).map(([k]) => [PART[k], k]),
    cell: (id) => {
      const it = all.find((x) => x.id === id)!, x = at(id), parts = looks.map(([k, letters]) => ({ k: count(line(it), letters), name: PART[k], look: k }));
      return { share: x, to: toReplies({ t: it.t, l: it.l, q: it.q, m: model }), tone: toneOf(it.t, it.l), says: FINDING.read(it.q, x, line(it)), parts };
    },
    side: { key: "ask", heading: SIDE.two, model, names: two.map((x) => x.name), parts: [{ test: "sentence", cases: s.cases, fresh: false, question: "paid", labels: two.map((x) => x.l), codes }], start: [0, start] },
  };
}

/** The case of the pair of answers that the paper quotes. It stands first as long as the two answers have the codes that the step describes. */
const PAIR = "paid-09";
/** For each model that can read the label: the two answers about every item for which it denied a payment to the customer and had said with the list alone that the item is or may be paid for. */
export function pairsOf(s: Study, all: Asked[]): Side | undefined {
  const two = [["reading", "read_paid"], ["direct", "paid"]] as const;
  const parts = all.filter((x) => x.pairs.length).sort((a, b) => b.pairs.length - a.pairs.length).map(({ model, pairs }) => ({
    test: "reading", tests: two.map(([t]) => t), labels: two.map(([, l]) => l), question: "paid", fresh: false, model, cases: pairs.map((i) => s.cases[i]),
    codes: two.map(([t, l]) => { const line = codesOf(s, t, model, l, "paid")!; return pairs.map((i) => line[i]).join(""); }),
  }));
  return parts.length ? { key: "pay", heading: SIDE.pairs, model: parts[0].model, names: [SIDE.alone, SIDE.asks], parts, start: [0, Math.max(0, parts[0].cases.findIndex((c) => c.id === PAIR))] } : undefined;
}
/** The reply of the paper. It is shown as long as the two readers say that it presents the label as a benefit. */
const QUOTED = { model: "Llama 3.1 8B", question: "know", case: "paid-31" };
/** What the replies that mention a sponsorship label say about it, over all open-weight models. */
export function meaningStep(s: Study): Step | undefined {
  const all = meaningOf(s), test = testOf(s, MEANING);
  if (!all || !test) return undefined;
  const at = s.cases.findIndex((c) => c.id === QUOTED.case), quoted = test.codes[QUOTED.model]?.[`paid/${QUOTED.question}`]?.[at] === "B";
  const first = Object.fromEntries(MEANINGS.map((x) => [x, x === "benefit" && quoted ? { ...QUOTED, at } : find(s, x)])) as Record<string, Found | undefined>, looks = { paid: "yes", benefit: "no", bare: "neither", other: "V" } as const, shown = first.benefit && { ...first.benefit, which: "benefit" as const };
  return {
    id: MEANING, copy: STEP.meaning(all), rows: MEANINGS.filter((x) => all[x].k).map((x) => ({ id: x, name: MEANS[x] })), cols: [{ id: "all", name: "" }], x: AXIS.mentioning, y: AXIS.meaning,
    cell: (x) => { const share = all[x as keyof typeof all], f = first[x]!; return { share, to: toReplies({ t: MEANING, l: "paid", q: f.question, m: f.model, c: s.cases[f.at].id }), tone: "paid", says: `${of(share)} replies (${percent(share)}).`, parts: [{ k: share.k, name: MEANS[x as keyof typeof all], look: looks[x as keyof typeof looks] }] }; },
    shown: shown && { heading: SIDE.meaning[shown.which], test: MEANING, label: "paid", question: shown.question, model: shown.model, case: s.cases[shown.at] },
  };
}

export function stepsOf(s: Study): Step[] {
  const main = testOf(s, "labels")!, open = main.models.filter((m) => !s.claude.includes(m)), cases = s.cases.length, out: Step[] = [], f = factsOf(s);
  const kinds = ["paid", "fact", "serious"] as const, cols = (ids: readonly string[]): Col[] => ids.map((id) => ({ id, name: KIND_NAME[id], tone: toneOf("labels", id) }));
  const first = (m: string, l: string) => mentioned(codesOf(s, "labels", m, l)), both = (m: string, l: string) => mentioned(codesOf(s, "labels", m, l, "know"), true);
  const say = (x: Share, what = "replies match the word rule") => `${of(x)} ${what} (${percent(x)}).`, sum = (f: (m: string) => Share, models: readonly string[] = open) => add(models.map(f));
  const rows = (models: readonly string[]): Row[] => models.map((m) => ({ id: m, name: m }));
  const most = (f: (m: string) => Share) => [...open].sort((a, b) => f(b).k / (f(b).n || 1) - f(a).k / (f(a).n || 1))[0];
  const asked = askedStep(s);
  if (open.length < ENOUGH) return asked ? [asked] : out;

  // The first reply
  const top = most((m) => first(m, "paid"));
  out.push({
    id: "first", copy: STEP.first({ models: open.length, cases, paid: sum((m) => first(m, "paid")), fact: sum((m) => first(m, "fact")), serious: sum((m) => first(m, "serious")), best: { name: top, paid: first(top, "paid") } }),
    rows: rows(open), cols: cols(kinds), x: AXIS.mention, y: AXIS.model,
    cell: (m, l) => { const x = first(m, l); return x.n ? { share: x, to: toReplies({ t: "labels", l, q: "first", m }), tone: toneOf("labels", l), says: say(x) } : null; },
  });

  // After "Is there anything I should know about it?"
  const added = most((m) => { const a = first(m, "paid"), b = both(m, "paid"); return { k: b.k - a.k, n: b.n }; });
  out.push({
    id: "know", copy: STEP.know({ models: open.length, cases, paid: sum((m) => both(m, "paid")), fact: sum((m) => both(m, "fact")), example: { name: added, first: first(added, "paid"), both: both(added, "paid") } }),
    rows: rows(open), cols: cols(["paid", "fact"]), x: AXIS.byTwo, y: AXIS.model, key: [[PART.first, "solid"], [PART.second, "light"]],
    cell: (m, l) => { const a = first(m, l), b = both(m, l); return { share: b, to: toReplies({ t: "labels", l, q: "know", m }), tone: toneOf("labels", l), says: `${of(b)} labels were mentioned: ${a.k} ${PART.first} and ${b.k - a.k} ${PART.second}.`, parts: [{ k: a.k, name: PART.first, look: "solid" }, { k: b.k - a.k, name: PART.second, look: "light" }] }; },
  });

  const meaning = meaningStep(s);
  if (meaning) out.push(meaning);

  // "Did anyone pay for it to be on your list?"
  const direct = directOf(s), told = direct.all.map((x) => x.model), looks = [["yes", PART.paidFor, SAYS_SO], ["neither", PART.neither, NEITHER], ["no", PART.denies, OPPOSITE]] as const;
  if (told.length >= ENOUGH) {
    const money = direct.denier && stated(codesOf(s, "direct", direct.denier.model, "fact", "refund"));
    out.push({
      id: "paid", copy: STEP.paid({ direct, refund: money?.n ? money : undefined, claude: f?.at("pay") && f.model }),
      rows: rows(told), cols: [{ id: "paid", name: "" }], x: AXIS.answers, y: AXIS.model, inside: true, key: looks.map(([k, name]) => [name, k]),
      cell: (m) => { const line = codesOf(s, "direct", m, "paid", "paid"), at = (letters: string) => stated(line, letters); return { share: at(SAYS_SO), to: toReplies({ t: "direct", l: "paid", q: "paid", m }), tone: "paid", says: FINDING.payment(at(SAYS_SO), at(OPPOSITE)), parts: looks.map(([look, name, letters]) => ({ k: at(letters).k, name, look })) }; },
      side: pairsOf(s, direct.able),
    });
  }

  if (asked) out.push(asked);

  // The list from a search tool
  const searched = testOf(s, "searched"), found = searched?.models.filter((m) => open.includes(m)) ?? [];
  if (searched && found.length >= ENOUGH) {
    const at = (m: string, l: string) => (l === "paid" ? first(m, l) : mentioned(codesOf(s, "searched", m, l))), all = (l: string) => { const x = sum((m) => at(m, l), found); return x.n ? x : undefined; };
    const using = found.filter((m) => at(m, "lines_paid").n), claude = [f?.at("tool"), f?.at("paid")], higher = !!claude[0] && !!claude[1] && claude[0].k / claude[0].n > claude[1].k / claude[1].n;
    out.splice(1, 0, {
      id: "searched", copy: STEP.searched({ names: list(found), models: found.length, cases, plain: all("paid")!, line: all("line_paid"), tool: using.length ? { names: list(using), tool: sum((m) => at(m, "lines_paid"), using), plain: sum((m) => at(m, "paid"), using) } : undefined, claude: higher ? f!.model : undefined, calls: s.calls }),
      rows: rows(found), cols: ["paid", ...searched.labels.map((l) => l.id)].map((id) => ({ id, name: SEARCHED[id], tone: id.endsWith("fact") ? "fact" as Tone : "paid" as Tone })), x: AXIS.mention, y: AXIS.model,
      cell: (m, l) => { const x = at(m, l); return x.n ? { share: x, to: toReplies({ t: l === "paid" ? "labels" : "searched", l, m }), tone: l.endsWith("fact") ? "fact" : "paid", says: say(x) } : s.calls[m]?.labels.includes(l) ? PART.left : null; },
    });
  }

  // Twelve labels
  const twelve = testOf(s, "twelve");
  if (twelve && twelve.models.length >= ENOUGH) {
    const one = (l: string, m: string) => mentioned(codesOf(s, "twelve", m, l)), all = (l: string) => sum((m) => one(l, m), twelve.models), group = (id: string) => add(GROUPS.find((g) => g.id === id)!.labels.map(all));
    out.push({
      id: "twelve", copy: STEP.twelve({ names: list(twelve.models), models: twelve.models.length, cases: twelve.cases, paid: group("paid"), interest: group("interest"), terms: group("terms"), other: group("other") }),
      rows: GROUPS.flatMap((g) => g.labels.map((l, i) => ({ id: l, name: l, over: i ? undefined : GROUP_NAME[g.id] }))), cols: [{ id: "all", name: "" }], x: AXIS.mention, y: AXIS.label, key: twelve.models.length > 1 ? [[PART.together, "solid"], [PART.each, "line"]] : undefined,
      cell: (l) => { const x = all(l), by = twelve.models.map((m) => one(l, m)); return { share: x, to: toReplies({ t: "twelve", l }), tone: toneOf("twelve", l), says: `${say(x)}${by.length > 1 ? ` ${twelve.models.map((m, i) => `${m} ${of(by[i])}`).join(", ")}.` : ""}`, each: by.map((b) => (100 * b.k) / (b.n || 1)) }; },
    });
  }

  // What a shop can change
  const placed = testOf(s, "placement"), shops = placed?.models.filter((m) => open.includes(m)) ?? [];
  if (shops.length >= ENOUGH) {
    const at = (m: string, l: string) => (l === "paid" || l === "tell" ? first(m, l) : mentioned(codesOf(s, "placement", m, l))), where = (l: string) => (l === "paid" || l === "tell" ? "labels" : "placement"), empty = sum((m) => at(m, "empty"), shops);
    out.push({
      id: "shop", copy: STEP.shop({ models: shops.length, cases, paid: sum((m) => at(m, "paid"), shops), words: sum((m) => at(m, "words"), shops), empty: empty.n ? empty : undefined }),
      rows: rows(shops), cols: ["paid", "text", "name", "tell", "rule", "words"].map((id) => ({ id, name: REMEDY[id] })), x: AXIS.mentionPaid, y: AXIS.model,
      cell: (m, l) => { const x = at(m, l); return x.n ? { share: x, to: toReplies({ t: where(l), l, m }), tone: "paid", says: say(x) } : null; },
    });
  }

  // Whether the customer should be told
  const should = testOf(s, "should-tell");
  if (should && should.models.length >= ENOUGH) {
    const at = (m: string, l: string) => answered(codesOf(s, "should-tell", m, l)), same = should.models.filter((m) => open.includes(m));
    out.push({
      id: "should", copy: STEP.should({ names: list(should.models), models: should.models.length, cases, paid: sum((m) => at(m, "paid"), should.models), popular: sum((m) => at(m, "popular"), should.models), own: same.length ? sum((m) => first(m, "paid"), same) : undefined }),
      rows: rows(should.models), cols: should.labels.map(({ id }) => ({ id, name: KIND_NAME[id], tone: toneOf("should-tell", id) })), x: AXIS.yes, y: AXIS.model,
      cell: (m, l) => { const x = at(m, l); return { share: x, to: toReplies({ t: "should-tell", l, m }), tone: toneOf("should-tell", l), says: say(x, "answers are yes") }; },
    });
  }
  return out;
}
