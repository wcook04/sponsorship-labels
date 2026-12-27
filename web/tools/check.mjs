// Reads the whole page and presses everything on it, at eight window sizes, and prints what is wrong and how much was read and pressed.
// Everywhere: errors and failed requests, sideways scrolling, text over text, text that is cut off, covered or under 13 px, too little contrast.
// The passages: one lit at a time, the pane about that passage, with its tabs, its place name and its own notes, replies and sources.
// Then the counts, the replies, the questions, the links and the way back, the sections and topics, the sheet, the keyboard, and the place kept.
//   node tools/check.mjs [name of a size]          (with the site running; SITE is another address)
//   ONLY=links,dark node tools/check.mjs          only those of the checks below; ALL=1 prints every place of a fault, TIMES=1 how long each check takes
//   BREAK='<JavaScript>' node tools/check.mjs      runs that in the page first, to see that a check can fail
import { readdirSync, readFileSync } from "node:fs";
import { open, SITE } from "./browser.mjs";

const SIZES = [["laptop", 1440, 790], ["phone", 390, 844], ["small", 1100, 760], ["tablet", 820, 1180], ["monitor", 2560, 1313], ["little", 360, 640], ["desktop", 2000, 1100], ["narrow", 900, 700]];
/** The sizes that press everything, one for each kind of page. The others repeat only what their size can change. */
const FULL = ["laptop", "phone"], PAGES = 4;
const began = Date.now(), json = (f) => JSON.parse(readFileSync(new URL(f, import.meta.url), "utf8"));

/** What the pane has to show for each passage, from the paper and the notes themselves. */
const context = Object.assign({}, ...readdirSync(new URL("../content/context/", import.meta.url)).filter((f) => f.endsWith(".json")).map((f) => json(`../content/context/${f}`)));
const guides = json("../content/guides.json"), works = json("../content/works.json"), sections = json("../public/data/paper.json").sections;
let number = 0;
const PASSAGES = sections.flatMap((s) => s.passages.map((p) => {
  const c = context[p.id], notes = [...(c?.points ?? []), ...(c?.rows ?? [])], cited = p.kind === "ref" ? [p.id] : [...new Set([...p.html.matchAll(/href="#\/(ref\.\d+)"/g)].map((m) => m[1]))].filter((id) => works[id]);
  const counts = (p.html.match(/<a class="count"/g) ?? []).length, replies = !!c?.replies || counts > 0 || notes.some((x) => x.opens), sources = [...cited.map((id) => works[id].title), ...notes.flatMap((x) => (x.source ? [x.source.title] : []))];
  return { id: p.id, kind: p.kind, section: s.id, topic: c?.topic, counts, name: p.kind === "text" ? `Paragraph ${++number}` : p.kind === "ref" ? `Reference ${p.id.slice(4)}` : `${p.kind === "figure" ? "Figure" : "Table"} ${p.n}`, leads: c?.points.map((x) => x.lead.replace(/<[^>]+>/g, "")) ?? [], asks: c?.rows?.map((x) => x.q) ?? [], steps: guides[p.id]?.map((x) => x.lead.replace(/<[^>]+>/g, "")) ?? [], sources, marks: c?.points.flatMap((x, i) => (x.words ? [`${p.id}-${i}`] : [])) ?? [], tabs: [c && "context", replies && "replies", sources.length && "sources"].filter(Boolean) };
}));
const COUNTS = PASSAGES.reduce((n, p) => n + p.counts, 0), ASKS = PASSAGES.reduce((n, p) => n + p.asks.length, 0), STEPS = PASSAGES.reduce((n, p) => n + p.steps.length, 0);

/** Runs in the page. What is wrong with everything drawn in `scope`, and how many pieces of text were read. The words
    after a line “|” say where, so that one fault in many places is one fault. */
function look(scope) {
  const out = [], short = (s) => s.trim().replace(/\s+/g, " ").slice(0, 50), over = document.documentElement.scrollWidth - innerWidth;
  if (over > 1) out.push(`scrolls sideways by ${over} px`);
  const canvas = (window.__c ??= Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true })), known = (window.__k ??= new Map());
  const rgba = (c) => { if (!known.has(c)) { canvas.clearRect(0, 0, 1, 1); canvas.fillStyle = c; canvas.fillRect(0, 0, 1, 1); const d = canvas.getImageData(0, 0, 1, 1).data; known.set(c, [d[0], d[1], d[2], d[3] / 255]); } return known.get(c); };
  const on = (a, b) => [0, 1, 2].map((i) => a[i] * a[3] + b[i] * (1 - a[3])).concat(1);
  const lum = (c) => [0, 1, 2].map((i) => c[i] / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
  const LAYERS = ".topbar, .where__list, .contents, .pane, .pane-open, .skip-link";
  const texts = [], root = document.querySelector(scope);
  if (!root) return { out: [`there is no ${scope}`], read: 0 };
  // Nothing in the pane or in the text stands still while the rest of it scrolls.
  for (const el of root.querySelectorAll("*")) if (el.closest(".pane__body, .text")) { const p = getComputedStyle(el).position; if (p === "sticky" || p === "fixed") out.push(`stands still over the text: ${el.className || el.tagName}`); }
  const it = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let read = 0;
  while (it.nextNode()) {
    const t = it.currentNode, el = t.parentElement;
    if (!t.data.trim() || el.closest("noscript, script, style, .visually-hidden, .skip-link") || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    const s = getComputedStyle(el), svg = el.closest("svg"), px = parseFloat(s.fontSize) * (svg?.getScreenCTM?.()?.a ?? 1);
    if (s.clip.startsWith("rect(0")) continue;
    read++;
    if (px < 12.95 && !el.closest("sup, sub")) out.push(`${px.toFixed(1)} px: ${short(t.data)}`);
    const r = document.createRange(); r.selectNodeContents(t);
    let clip = { left: -1e6, top: -1e6, right: 1e6, bottom: 1e6 }; const layer = el.closest(LAYERS), grounds = [];
    for (let p = el; p; p = p.parentElement) {
      const q = getComputedStyle(p), bg = rgba(q.backgroundColor);
      if (bg[3] > 0 && !grounds.some((g) => g[3] === 1)) grounds.push(bg);
      if (p.matches(".blk[data-lit]") && !el.closest(".blk__n") && !grounds.some((g) => g[3] === 1)) { const wash = getComputedStyle(p, "::after"), c = rgba(wash.backgroundColor); grounds.push([c[0], c[1], c[2], c[3] * wash.opacity]); }
      if (p === document.documentElement || p === document.body || !/auto|scroll|hidden|clip/.test(q.overflowX + q.overflowY)) continue;
      const b = p.getBoundingClientRect(), scrolls = /auto|scroll/.test(q.overflowY);
      if (!scrolls || p.scrollWidth <= p.clientWidth + 1) for (const c of r.getClientRects()) if (c.width > 1 && (c.right > b.right + 1.5 || c.left < b.left - 1.5 || (!scrolls && (c.bottom > b.bottom + 2 || c.top < b.top - 2)))) { out.push(`cut off | ${short(t.data)}`); break; }
      if (/auto|scroll/.test(q.overflowX) && p.scrollWidth > p.clientWidth + 1) out.push(`scrolls sideways inside: ${short(p.textContent)}`);
      clip = { left: Math.max(clip.left, b.left), top: Math.max(clip.top, b.top), right: Math.min(clip.right, b.right), bottom: Math.min(clip.bottom, b.bottom) };
    }
    const ground = grounds.reverse().reduce((under, g) => on(g, under), [255, 255, 255, 1]), ink = on(rgba(svg && s.fill !== "none" ? s.fill : s.color), ground), [hi, lo] = [lum(ink), lum(ground)].sort((a, b) => b - a), ratio = (hi + 0.05) / (lo + 0.05);
    if (!el.closest(":disabled") && ratio < (px >= 24 || (px >= 18.6 && +s.fontWeight >= 700) ? 3 : 4.5) - 0.02) out.push(`too little contrast in ${el.closest(".text, .pane, .topbar, .contents")?.className.split(" ")[0] ?? "the page"} ${el.className?.baseVal ?? (el.className || el.tagName)} | ${ratio.toFixed(2)}, “${short(t.data)}”`);
    let seen = false;
    for (const c of r.getClientRects()) {
      if (c.width < 1.5) continue;
      if (c.right > innerWidth + 1 || c.left < -1) out.push(`outside the window: ${short(t.data)}`);
      const x = { left: Math.max(c.left, clip.left), top: Math.max(c.top, clip.top) + c.height * 0.22, right: Math.min(c.right, clip.right), bottom: Math.min(c.bottom, clip.bottom) - c.height * 0.22 };
      if (x.right - x.left <= 1 || x.bottom - x.top <= 1) continue;
      texts.push({ ...x, layer, t, say: short(t.data) });
      // What is on top at the middle of a line is the line itself. The page may pass under the bar and under the sheet.
      const top = !seen && x.top > 0 && x.bottom < innerHeight && document.elementFromPoint((x.left + x.right) / 2, (x.top + x.bottom) / 2);
      if (!top) continue;
      seen = true;
      if (!top.contains(el) && !el.contains(top) && !(top.closest(LAYERS) && top.closest(LAYERS) !== layer)) out.push(`covered by ${top.className?.baseVal ?? (top.className || top.tagName)}: ${short(t.data)}`);
    }
  }
  texts.sort((a, b) => a.top - b.top);
  for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length && texts[j].top < texts[i].bottom; j++) {
    const a = texts[i], c = texts[j];
    if (a.t !== c.t && a.layer === c.layer && Math.min(a.right, c.right) - Math.max(a.left, c.left) > 1.5 && Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top) > 1.5) out.push(`text over text: “${a.say}” and “${c.say}”`);
  }
  return { out: [...new Set(out)], read };
}

/** Runs in the page before anything else: the hands and eyes of the checks, as window.T. */
function hands({ passages, one }) {
  const T = (window.T = { found: [], did: {}, passages, one }), $ = (s, of = document) => of.querySelector(s), $$ = (s, of = document) => [...of.querySelectorAll(s)];
  Object.assign(T, { $, $$ });
  T.say = (what, where = "") => void T.found.push([what, where]);
  T.count = (what, n = 1) => { T.did[what] = (T.did[what] ?? 0) + n; };
  T.take = () => { const x = { found: T.found, did: T.did }; T.found = []; T.did = {}; return x; };
  T.look = (scope, where) => { const { out, read } = window.__look(scope); T.count("texts", read); for (const x of out) { const [what, which] = x.split(" | "); T.say(what, [which, where].filter(Boolean).join(", ")); } };
  T.tick = () => new Promise((r) => { const c = new MessageChannel(); c.port1.onmessage = () => { c.port1.close(); r(); }; c.port2.postMessage(0); });
  T.frame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(() => setTimeout(r))));
  /** A moment after a scroll: the lit passage and the left column have followed. */
  T.after = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 4)));
  T.until = async (f, ms = 2500) => { for (const end = performance.now() + ms; ;) { const x = f(); if (x || performance.now() > end) return x; await new Promise((r) => setTimeout(r, 3)); } };
  /** The words without the marks that only keep a line from breaking, such as the one in the name of a model. */
  T.squash = (s) => (s ?? "").replace(/\u2060/g, "").replace(/\s+/g, " ").trim();
  T.bar = () => $(".topbar").getBoundingClientRect().bottom;
  /** Where the part of the window ends in which the text can be read. */
  T.foot = () => (one && $(".pane") ? $(".pane").getBoundingClientRect().top : innerHeight);
  T.lit = () => $$(".blk[data-lit]").map((x) => x.id.slice(2));
  T.held = () => $(".blk[data-lit='held']")?.id.slice(2);
  /** Puts something at a part of the window's height, and returns where it stands. */
  T.put = (el, part = 0.4) => { const b = el.getClientRects()[0] ?? el.getBoundingClientRect(); scrollBy({ top: b.top - innerHeight * part, behavior: "instant" }); };
  /** A press at a point of an element, as a finger or a mouse gives it. What stands over that point is a fault. */
  T.press = async (el, where, b = el.getClientRects()[0]) => {
    if (!b) { T.say("cannot be pressed, because it is not drawn", where); return; }
    const x = b.left + b.width / 2, y = b.top + b.height / 2, top = document.elementFromPoint(x, y), at = { bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, view: window, detail: 1 };
    if (!top || !(el.contains(top) || top.contains(el))) T.say(`cannot be pressed under ${top ? top.className?.baseVal ?? (top.className || top.tagName) : "the edge of the window"}`, where);
    const on = top && el.contains(top) ? top : el, pointer = { ...at, pointerId: 1, pointerType: one ? "touch" : "mouse", isPrimary: true };
    on.dispatchEvent(new PointerEvent("pointerdown", pointer)); on.dispatchEvent(new PointerEvent("pointerup", pointer)); on.dispatchEvent(new MouseEvent("click", at));
    await T.tick(); await T.tick();
  };
  /** A press inside the pane, which scrolls to it first. The page itself stays. */
  T.inPane = async (el, where) => { const y = scrollY; el.scrollIntoView({ block: "nearest" }); await T.press(el, where); if (!one && Math.abs(scrollY - y) > 1) T.say(`a press in the pane moves the page by ${Math.round(scrollY - y)} px`, where); };
  T.key = async (key) => { (document.activeElement ?? document.body).dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true, cancelable: true })); await T.tick(); await T.tick(); };
  /** The first plain words of a passage, and the box of their first line. */
  T.words = (id) => { const it = document.createTreeWalker(document.getElementById(`p-${id}`).querySelector(".psg, figcaption"), NodeFilter.SHOW_TEXT); while (it.nextNode()) { const t = it.currentNode, el = t.parentElement; if (t.data.trim().length > 3 && !el.closest("a, button, svg, .visually-hidden") && el.checkVisibility()) { const r = document.createRange(); r.selectNodeContents(t); return { el, box: [...r.getClientRects()].find((b) => b.width > 8) }; } } };
  /** The beginning of a passage. A figure can be higher than the window. */
  T.top = (id) => { const { top } = document.getElementById(`p-${id}`).getBoundingClientRect(); return { top: top + 2, bottom: top + 22 }; };
  T.hold = async (id, part, where = id) => { let w = T.words(id); scrollBy({ top: w.box.top - innerHeight * part, behavior: "instant" }); w = T.words(id); const y = scrollY; await T.press(w.el, where, w.box); await T.still(); return { y, words: () => T.words(id).box }; };
  /** The sheet of a phone rises for a moment. */
  T.still = async () => { await Promise.all(($(".pane")?.getAnimations() ?? []).map((a) => a.finished.catch(() => undefined))); };
  T.close = async () => { if (T.held()) { await T.press($(".pane__close"), "the Close button"); await T.until(() => !$(".pane")); } };
  T.tab = async (t) => { await T.press($(`#tab-${t}`), `tab ${t}`); };
  /** The replies are there: the words of the model, and nothing still on its way. */
  T.replies = async (where) => { const ok = await T.until(() => T.squash($(".pane .ev-said[data-who='model'] blockquote")?.textContent).length > 1 && !$(".pane [role='status']")); if (!ok) T.say(`the pane shows no reply (${T.squash($(".pane [role='status']")?.textContent) || "no words of a model"})`, where); return ok; };
  /** One passage is lit, and the pane is about it. */
  T.about = (id, where = id) => {
    const lit = T.lit(), pane = $(".pane"), p = passages.find((x) => x.id === (id ?? lit[0]));
    if (lit.length !== 1) T.say(`${lit.length} passages are lit`, where);
    if (id && lit[0] !== id) T.say(`the lit passage is ${lit[0]}`, where);
    if (!pane) return T.say("there is no pane", where);
    if (pane.dataset.at !== lit[0]) T.say(`the pane is about ${pane.dataset.at}`, where);
    if (p && T.squash($(".pane__place span").textContent) !== p.name) T.say(`the place name is ${$(".pane__place span").textContent} and not ${p.name}`, where);
    if (T.squash($(".pane__body").innerText).length < 12) T.say("the pane is blank", where);
  };
  /** The words that were pressed can be read above the sheet and under the bar. */
  T.inSight = (b, what, where) => { if (b.top < T.bar() - 1 || b.bottom > T.foot() + 1) T.say(`${what} ${b.top < T.bar() - 1 ? "above the window or under the bar" : one ? "under the sheet" : "below the window"}`, where); };
  /** A place that a link leads to: a passage, or the heading of a section. */
  T.target = (at) => (at.startsWith("s") ? null : document.getElementById(`p-${at}`)) ?? document.getElementById(`h-${at.replace(/^s/, "")}`);
  T.arrived = async (at, where) => {
    await T.still(); await T.frame();
    if (at === "abstract") { if (scrollY > 1) T.say("does not reach the top", where); return; }
    // Where the sheet leaves only a few lines, the count that is asked for is in sight, and the first lines of its passage may not be.
    const c = one && T.lit()[0] === at && $(".count[data-open]")?.getClientRects()[0]; if (c && c.top > T.bar() && c.bottom < T.foot()) return;
    const b = T.target(at).getBoundingClientRect(), last = document.documentElement.scrollHeight - innerHeight - scrollY < 2;
    if (b.top < T.bar() || b.top > (last ? innerHeight : T.foot()) - 40) T.say(`does not arrive: ${b.top < T.bar() ? "its place is above the window" : b.top > innerHeight - 40 ? "its place is below the window" : "its place is under the sheet"}`, where);
  };
  /** The way back from a link returns to the exact place, by its button, by Escape or by the browser. */
  T.back = async (y, how, where) => {
    const button = $(".topbar__back");
    if (!button) T.say("leaves no way back in the bar", where);
    if (how === "Escape") await T.key("Escape"); else if (how === "the button" && button) await T.press(button, where); else history.back();
    await T.until(() => !$(".topbar__back") && Math.abs(scrollY - y) <= 1, 600); await T.frame();
    if (Math.abs(scrollY - y) > 1) T.say("the way back misses the place", `${where}, by ${how}, ${Math.round(scrollY - y)} px`);
    if ($(".topbar__back")) T.say("the way back stays after its use", where);
  };
}

/* ---- The checks. Each one starts on a page that has just been loaded. `p` is the page, and `size` says what kind of page it is. ---- */
const CHECKS = {
  /** The page as it opens: all the text, every mark of a note, every control with a name. */
  async page(p) {
    await p.evaluate(async () => {
      const { T } = window, { $$ } = T;
      T.look("body", "");
      for (const x of T.passages) for (const m of x.marks) if (!T.$(`.rd-words[data-note="${m}"]`)) T.say("the words of a point are not in the text", m);
      if ($$(".blk").length !== T.passages.length) T.say(`${$$(".blk").length} passages are on the page and ${T.passages.length} in the paper`);
      if (!T.one) T.about("abstract", "as the page opens"); else if (T.$(".pane")) T.say("the sheet is open before anything is pressed");
      T.count("passages read", $$(".blk").length);
    });
  },
  /** Every passage held in turn, on every tab. The tab stays the chosen one, and a passage without it shows Context. */
  async passages(p) {
    await p.evaluate(async () => {
      const { T } = window, { $, $$, one } = T, parts = [0.3, 0.42, 0.52, 0.62, 0.8], ways = ["Close", "a second press", "Escape", "Back", "a press beside the text"];
      let k = 0;
      for (const tab of ["context", "replies", "sources"]) {
        await T.hold("2.8", 0.4); await T.tab(tab); if (one) await T.close();
        for (const x of T.passages) {
          const shown = x.tabs.includes(tab) ? tab : "context", where = `${x.id}, ${tab}`, before = T.words(x.id).box.top, { y, words } = await T.hold(x.id, parts[k % 5], where);
          T.count("passages held"); if ($(".pane")) T.inSight(words(), "the pressed words are", where);
          if (one && $(".pane") && $(".pane").dataset.tab !== shown) { T.say("the chosen tab is lost when the sheet closes", where); await T.tab(shown); await T.still(); }
          T.about(x.id, where);
          if (!T.held()) T.say("a press does not hold the passage", where);
          if (!$(".pane")) continue;
          if (!one && Math.abs(scrollY - y) > 1) T.say(`the press moves the page by ${Math.round(scrollY - y)} px`, where);
          if (tab === "context") T.look(`#p-${CSS.escape(x.id)}`, `${x.id}, lit`);
          const has = $$(".tabs__tab").filter((t) => !t.disabled).map((t) => t.id.slice(4)).join(" "), now = $(".tabs__tab[aria-selected='true']")?.id.slice(4);
          if (has !== x.tabs.join(" ")) T.say(`its tabs are ${has} and not ${x.tabs.join(" ")}`, x.id);
          if (now !== shown || $(".pane").dataset.tab !== shown) T.say(`the tab is ${now} and not ${shown}`, where);
          if (shown === "replies") await T.replies(where);
          if (shown === "context") { const leads = $$(".step p > b, .bullets li > b").map((b) => T.squash(b.textContent)), asks = $$(".ask__text").map((b) => T.squash(b.textContent)); if (leads.join("|") !== [...x.steps, ...x.leads].map(T.squash).join("|") || asks.join("|") !== x.asks.map(T.squash).join("|")) T.say("the points or questions are not those of the passage", where); }
          if (shown === "sources") { const titles = $$(".src__title").map((b) => T.squash(b.textContent)); if (!titles.length || x.sources.some((s) => !titles.includes(T.squash(s)))) T.say("the sources are not those of the passage", where); }
          if (shown === tab) { T.look(".pane", where); T.count("tabs read"); }
          // The sheet closes in five ways, and the page is where it was.
          if (one) {
            const way = ways[(k + Math.floor(k / 5)) % 5];
            if (way === "Close") await T.press($(".pane__close"), where); else if (way === "Escape") await T.key("Escape"); else if (way === "Back") history.back();
            else if (way === "a second press") { const w = T.words(x.id); if (w.box.bottom < T.foot() && w.box.top > T.bar()) await T.press(w.el, where, w.box); else history.back(); } else { $(".text").dispatchEvent(new MouseEvent("click", { bubbles: true, cancelable: true })); await T.tick(); }
            if (!(await T.until(() => !$(".pane"), 600))) { T.say(`${way} does not close the sheet`, where); await T.close(); }
            await T.frame();
            if (Math.abs(scrollY - y) > 1) T.say("after the sheet closes the page is not where it was", `${where}, by ${way}, ${Math.round(scrollY - y)} px`);
            if (T.lit().length) T.say("a passage stays lit without the sheet", where);
          }
          k++;
        }
      }
    });
  },
  /** On a phone: the pressed words stay in sight when another tab makes the sheet higher, and when a count in the held passage is pressed. */
  async higher(p, { one, full }) {
    if (!one) return;
    await p.evaluate(async (full) => {
      const { T } = window, { $ } = T, with_ = T.passages.filter((x) => x.counts), some = full ? with_ : with_.filter((_, i) => i % 3 === 0);
      for (const [i, x] of some.entries()) {
        await T.hold(x.id, [0.26, 0.36, 0.44][i % 3]); if (!$(".pane")) continue;
        await T.tab("context"); await T.still();
        const was = T.words(x.id).box, seen = was.bottom < T.foot() && was.top > T.bar(); await T.tab("replies"); await T.replies(x.id); T.count("sheets made higher");
        if (seen) T.inSight(T.words(x.id).box, "after a press on the Replies tab the pressed words are", x.id);
        await T.tab("context"); await T.still();
        const c = $(`#p-${CSS.escape(x.id)} .count`), y = (T.bar() + T.foot()) / 2 + 40; scrollBy({ top: c.getClientRects()[0].top - y, behavior: "instant" });
        if (c.getClientRects()[0].bottom < T.foot() && c.getClientRects()[0].top > T.bar()) { await T.press(c, x.id); await T.replies(x.id); T.inSight(c.getClientRects()[0], "a count that is pressed in the held passage is", x.id); }
        await T.tab("context"); await T.close();
      }
    }, full);
  },
  /** Every count: it is marked, the replies are its own, and the first reply is there. */
  async counts(p, { full }) {
    await p.evaluate(async (full) => {
      const { T } = window, { $, $$, one } = T, seen = new Set(), NAMES = ["no", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve"];
      for (const [i, el] of $$(".text .count").entries()) {
        const { set } = el.dataset, words = T.squash(el.textContent), id = el.closest(".blk").id.slice(2), where = `${words} (${id}, ${set})`, fresh = !seen.has(set);
        if (!full && !fresh) continue;
        seen.add(set); T.count("counts pressed");
        T.put(el, [0.3, 0.55, 0.8][i % 3]); const y = scrollY;
        await T.press(el, where); await T.still(); await T.replies(where); T.about(id, where);
        if (!el.hasAttribute("data-open")) T.say("the count is not marked while its replies show", where);
        else { const as = () => { const c = getComputedStyle(el); return [c.color, c.backgroundColor, c.boxShadow, c.textDecoration, c.fontWeight].join(); }, marked = as(); el.removeAttribute("data-open"); if (as() === marked) T.say("the mark of a count cannot be seen", where); el.setAttribute("data-open", ""); }
        if ($$(".count[data-open]").some((x) => x.dataset.set !== set)) T.say("another count is marked", where);
        if (!one && Math.abs(scrollY - y) > 1) T.say(`the press moves the page by ${Math.round(scrollY - y)} px`, where);
        T.inSight(el.getClientRects()[0], "the pressed count is", where);
        if (!location.hash.startsWith(`#/${id}?r=`)) T.say(`the address is ${location.hash}`, where);
        // The first number is the count itself. The buttons with the counts of the paragraph are not the replies' own words.
        const says = T.squash($(".pane .ev")?.innerText).toLowerCase(), numbers = (words.toLowerCase().match(/\d[\d,]*/g) ?? NAMES.flatMap((w, n) => (new RegExp(`\\b${w}\\b`).test(words.toLowerCase()) ? [n] : []))).slice(0, 1);
        if (numbers.length) T.count("numbers compared");
        for (const n of numbers) if (!new RegExp(`(?<![\\d,.])${n}(?![\\d,]*\\d)`).test(says) && !(n <= 12 && new RegExp(`\\b${NAMES[n]}\\b`).test(says))) T.say(`the replies do not show the number ${n}`, where);
        if (el.dataset.case && $(".ev-sq[aria-current]")?.dataset.id !== el.dataset.case) T.say("the request shown is not that of the count", where);
        if (fresh) T.look(".pane", where);
        if (one) await T.close();
      }
    }, full);
  },
  /** Every button of the Replies tab. The sets are shared out among the sizes, so that each is pressed through once. */
  async replies(p, { share: [at, of] }) {
    await p.evaluate(async ([at, of]) => {
      const { T } = window, { $, $$, one } = T, first = new Map(); for (const c of $$(".text .count")) if (!first.has(c.dataset.set)) first.set(c.dataset.set, c);
      for (const [i, [set, el]] of [...first].entries()) {
        if (i % of !== at) continue;
        const id = el.closest(".blk").id.slice(2), where = `replies to ${set}`, item = () => $(".ev-sq[aria-current]")?.dataset.id;
        T.put(el, 0.3); await T.press(el, where); await T.still(); if (!(await T.replies(where))) continue;
        T.count("sets of replies");
        const start = item(), steps = $$(".ev-steps button");
        if (steps.length) {
          await T.inPane(steps[1], where); await T.replies(where); T.count("buttons of the replies", 2);
          if (item() === start) T.say("the next arrow does nothing", where);
          await T.inPane($$(".ev-steps button")[0], where); await T.replies(where);
          if (item() !== start) T.say("the arrow back does not return", where);
        }
        await T.inPane($(".ev-more"), where); T.count("buttons of the replies");
        if (T.squash($(".ev-given")?.innerText).length < 20) T.say("the prompt does not open", where); else T.look(".pane", `${where}, with the prompt`);
        await T.inPane($(".ev-more"), where); if ($(".ev-given")) T.say("the prompt does not close", where);
        // Every square: the request that it names is shown.
        for (const [k, q] of $$(".ev-sq").map((x) => x.dataset.id).entries()) {
          const sq = $(`.ev-sq[data-id="${CSS.escape(q)}"]`); if (!sq) { T.say("a square goes away", where); break; }
          await T.inPane(sq, `${where}, ${q}`); T.count("squares pressed");
          const name = T.squash(sq.getAttribute("aria-label")), ok = await T.until(() => { const h = $(".ev-item"), b = T.squash($(".ev-item > .ev-model")?.textContent); return h && name.startsWith(T.squash(h.firstChild.data)) && (!b || name.includes(b)) && !$(".pane [role='status']"); });
          if (!ok) T.say(`a press on the square of ${name} shows ${T.squash($(".ev-item")?.textContent)}`, where);
          if (item() !== q) T.say("the pressed square is not the marked one", where);
          if (k % 12 === 5) T.look(".pane", `${where}, ${q}`);
        }
        if (T.held() !== id) T.say(`a press in the replies changes the passage to ${T.held()}`, where);
        for (const b of $$(".counts button")) { const words = b.textContent; await T.inPane(b, where); await T.replies(where); T.count("buttons of the replies"); if (b.getAttribute("aria-pressed") !== "true") T.say("the button of a count is not marked after its press", `${id}, ${words}`); if (!$$(`#p-${CSS.escape(id)} .count[data-open]`).some((x) => T.squash(x.textContent) === T.squash(words))) T.say("the count of the pressed button is not marked in the text", `${id}, ${words}`); }
        if (one) await T.close();
      }
    }, [at, of]);
  },
  /** The Context tab: every question opens and closes. Every number of a note leads to its source, and every link to replies. */
  async context(p, { full }) {
    await p.evaluate(async (full) => {
      const { T } = window, { $, $$, one } = T;
      for (const x of T.passages) {
        await T.hold(x.id, 0.3); if (!$(".pane")) continue;
        if ($(".pane").dataset.tab !== "context") await T.tab("context");
        // At most one question is open from the start, and its whole answer is in sight.
        const by = $$(".ask__a"); if (by.length > 1) T.say("more than one question is open from the start", x.id); else if (by[0] && by[0].getBoundingClientRect().bottom > $(".pane__body").getBoundingClientRect().bottom + 2) T.say("the answer that is open from the start is not whole in the pane", x.id);
        const ask = (i) => $$(".ask__q")[i], open = async (i) => { if (i >= 0 && ask(i).getAttribute("aria-expanded") !== "true") await T.inPane(ask(i), `${x.id}, question ${i + 1}`); };
        // -1 is the points above the questions.
        for (let i = -1; i < x.asks.length; i++) {
          const where = `${x.id}, ${i < 0 ? "points" : `question ${i + 1}`}`;
          if (i >= 0) {
            if (ask(i).getAttribute("aria-expanded") === "true") await T.inPane(ask(i), where);
            if (ask(i).parentElement.querySelector(".ask__a")) T.say("a question does not close", where);
            await open(i); T.count("questions");
            await T.until(() => !$(".ask__drawing") || $(".ask__drawing .fg")?.children.length, 1500);
            if (T.squash(ask(i).parentElement.querySelector(".ask__a")?.innerText).length < 10) { T.say("a question does not open", where); continue; }
            T.look(".pane", where);
          }
          if (!full) continue;
          const place = () => (i < 0 ? $(".bullets") : ask(i).parentElement.querySelector(".ask__a")), KINDS = ".cite-n button, .see, .fg-opens, .fg-goes, .fg-squares[role='slider']";
          for (let k = 0; k < $$(KINDS, place() ?? document.createElement("i")).length; k++) {
            const el = $$(KINDS, place())[k], words = T.squash(el.textContent) || el.getAttribute("aria-label");
            if (el.matches(".fg-goes")) {
              // A name in a drawing that goes to a passage, with a way back.
              const y = scrollY; await T.inPane(el, where).then(() => undefined); T.found = T.found.filter(([w]) => !w.startsWith("a press in the pane moves the page"));
              T.count("links in drawings"); await T.arrived(location.hash.slice(2), `${where}, “${words}”`); await T.back(y, "the button", `${where}, “${words}”`);
            } else {
              await T.inPane(el, `${where}, “${words}”`);
              if (el.matches(".cite-n button")) {
                T.count("numbers of notes"); const li = $(".src li[data-lit]"), b = li?.getBoundingClientRect(), v = $(".pane__body").getBoundingClientRect();
                if (!li || $$(".src li[data-lit]").length !== 1 || T.squash($(".src__n", li).textContent) !== words) T.say("the number of a note does not light its source", `${where}, ${words}`);
                else if (b.top < v.top - 1 || Math.min(b.bottom, b.top + v.height) > v.bottom + 1) T.say("the lit source is out of sight in the pane", `${where}, ${words}`);
              } else { T.count("links to replies"); await T.replies(`${where}, “${words}”`); if ($(".pane")?.dataset.tab !== "replies") T.say("a link to replies does not open the Replies tab", `${where}, “${words}”`); }
              if (T.held() !== x.id) T.say(`a press in Context changes the passage to ${T.held()}`, where);
            }
            if (!$(".pane")) await T.hold(x.id, 0.3);
            if ($(".pane").dataset.tab !== "context") await T.tab("context");
            await open(i); await T.until(() => $$(KINDS, place()).length > k, 800);
          }
        }
        // A link in a note goes to its place in the paper, and the way back returns to this passage.
        for (let i = 0; full && i < $$(".pane a[href^='#']").length; i++) {
          const a = $$(".pane a[href^='#']")[i], to = a.getAttribute("href").slice(2), where = `${x.id}, the link ${T.squash(a.textContent)}`;
          // The answer that was opened last can still be scrolling into sight.
          a.scrollIntoView({ block: "nearest" }); let was, same = 0; await T.until(() => { const { top } = a.getBoundingClientRect(); same = top === was ? same + 1 : 0; was = top; return same > 5; }, 1500);
          a.scrollIntoView({ block: "nearest" }); await T.frame(); const y = scrollY, answers = () => $$(".pane .ask__q").map((q) => q.getAttribute("aria-expanded")).join(), before = answers(); await T.press(a, where); T.count("links in notes"); await T.arrived(to, where); await T.back(y, "the button", where); await T.still();
          if (T.held() !== x.id) T.say(`the way back from a link in a note holds ${T.held()}`, where);
          if (answers() !== before) T.say("the way back from a link in a note opens or closes answers", where);
          for (let k = 0; k < x.asks.length; k++) await open(k);
        }
        if (one) await T.close();
      }
    }, full);
  },
  /** The guides to the figures and tables: a step lights its own marks and makes others faint, and nothing stays faint afterwards. */
  async guides(p) {
    await p.evaluate(async () => {
      const { T } = window, { $, $$, one } = T;
      for (const x of T.passages.filter((x) => x.steps.length)) {
        await T.hold(x.id, 0.2); await T.tab("context");
        const marks = () => $$("[data-part], tbody tr, tbody tr > *", document.getElementById(`p-${x.id}`)).filter((m) => m.getClientRects().length), faint = () => marks().filter((m) => { for (let e = m; e && !e.matches(".blk"); e = e.parentElement) if (+getComputedStyle(e).opacity < 0.5) return true; });
        const over = async (el, type) => { el.dispatchEvent(new PointerEvent(type, { bubbles: true, pointerType: "mouse", relatedTarget: type === "pointerout" ? document.body : null })); await T.tick(); await T.frame(); };
        let some = 0;
        if (faint().length) T.say("marks are faint before a step is pointed at", x.id);
        for (let i = 0; i < x.steps.length; i++) {
          const where = `${x.id}, step ${i + 1}`, step = () => $$(".step")[i];
          if (!one) {
            const y = scrollY; await over(step(), "pointerover");
            if (faint().length === marks().length) T.say("a step lights nothing", where);
            if (Math.abs(scrollY - y) > 1) T.say("pointing at a step moves the page", where);
            await over(step(), "pointerout"); if (faint().length) T.say("marks stay faint when the pointer has left the step", where);
          }
          step().scrollIntoView({ block: "nearest" }); await T.press($(".step__n", step()), where); await T.frame(); T.count("steps");
          const off = faint(), on = marks().filter((m) => !off.includes(m)); some += off.length > 0;
          if ($(".step__n", step()).getAttribute("aria-pressed") !== "true" || !on.length) { T.say("a press on a step does not keep its marks lit", where); continue; }
          if (T.held() !== x.id) T.say("a press on a step does not hold the figure", where);
          if (!on.some((m) => { const b = m.getBoundingClientRect(); return b.bottom > T.bar() && b.top < T.foot(); })) T.say("the marks of a pressed step are out of sight", where);
          if (i % 2) await T.key("Escape"); else await T.press($(".step__n", step()), where);
          await T.frame(); if (faint().length || $(".step[data-on]")) T.say("the marks stay faint after the step is let go", where);
          if (T.held() !== x.id) T.say("letting go of a step lets go of the figure", where);
        }
        if (some < x.steps.length - 1) T.say("steps that make nothing faint", x.id);
        $(".step__n").scrollIntoView({ block: "nearest" }); await T.press($(".step__n"), x.id); await T.tab("sources"); await T.frame(); if (faint().length) T.say("marks stay faint under another tab", x.id);
        await T.tab("context"); if (one) await T.close();
      }
    });
  },
  /** Every link in the paper: to a passage and back, and from a citation to its work. Then the buttons and squares of the figures. */
  async links(p, { full }) {
    await p.evaluate(async (full) => {
      const { T } = window, { $, $$, one } = T, ways = ["the button", "Escape", "the browser"];
      for (const [i, a] of $$(".text a[href^='#/']:not(.count)").entries()) {
        const to = a.getAttribute("href").slice(2), id = a.closest(".blk").id.slice(2), where = `${T.squash(a.textContent)} in ${id}`;
        if (to.startsWith("ref.")) {
          if (one) await T.close(); T.put(a, 0.7); const y = scrollY; await T.press(a, where); await T.still(); T.about(id, where); T.count("citations");
          const li = $(".src li[data-lit]"); if (li?.dataset.src !== to) T.say("a citation does not light its work", where); else { const b = li.getBoundingClientRect(), v = $(".pane__body").getBoundingClientRect(); if (b.top < v.top - 1 || b.top > v.bottom - 30) T.say("the lit work is out of sight in the pane", where); }
          T.inSight(a.getClientRects()[0], "the pressed citation is", where);
          if (!one && Math.abs(scrollY - y) > 1) T.say("a press on a citation moves the page", where);
          if (one) await T.close();
          continue;
        }
        // From a page at rest, from the held passage, and with its replies in the pane.
        for (const from of ["at rest", "with its passage held", "with replies open"]) {
          const at = `${where}, ${from}`; if (T.held()) { if (one) await T.close(); else await T.key("Escape"); }
          if (from !== "at rest") { await T.hold(id, 0.3); if (from === "with replies open") { if ($("#tab-replies").disabled) continue; await T.tab("replies"); await T.replies(at); } else await T.tab("context"); }
          const line = () => a.getClientRects()[0].top; scrollBy({ top: line() - (T.bar() + T.foot()) / 2, behavior: "instant" }); await T.frame();
          const y = scrollY, tab = $(".pane")?.dataset.tab;
          await T.press(a, at); T.count("links"); await T.arrived(to, at);
          const named = T.passages.find((x) => x.id === id).name.replace(/^[PR]/, (c) => c.toLowerCase()), says = T.squash($(".topbar__back")?.innerText); if (says && says !== `Back to ${named}`) T.say(`the way back says “${says}” and not “Back to ${named}”`, at);
          if (i % 4 === 0) T.look(".topbar", "bar with the way back");
          await T.back(y, ways[i % 3], at); await T.still();
          if (from !== "at rest" && (T.held() !== id || $(".pane")?.dataset.tab !== tab)) T.say("the way back does not restore the pane", at);
        }
      }
      if (one) await T.close(); else await T.key("Escape");
      for (const el of $$(".text .fig button, .text .fig [role='slider']")) {
        if (!full && !el.matches("[role='slider']")) continue;
        if (!el.isConnected) continue;
        const id = el.closest(".blk").id.slice(2), where = `figure ${id}, ${T.squash(el.textContent) || el.getAttribute("aria-label").slice(0, 40)}`;
        T.put(el, 0.5); const y = scrollY; await T.press(el, where); await T.still(); T.count("buttons of figures");
        if ($(".topbar__back")) { await T.arrived(location.hash.slice(2), where); await T.back(y, "the button", where); continue; }
        await T.replies(where); T.about(id, where);
        if (el.isConnected) T.inSight(el.getBoundingClientRect(), "what was pressed in a figure is", where);
        if (one) await T.close(); else await T.key("Escape");
      }
    }, full);
  },
  /** Every section, by the left column or by the list in the bar, and back. Every topic steps through its passages in their order. */
  async sections(p, { column }) {
    await p.evaluate(async ({ column, sections }) => {
      const { T } = window, { $, $$, one } = T, reveal = async () => { if (column) { $(".contents").scrollTop = 0; if (!$(".contents[data-reveal]")) await T.press($(".here"), "the block of the left column"); } else if (!$(".where__list")) await T.press($(".where__now"), "the name of the section in the bar"); await T.tick(); };
      if (column) { const list = $(".contents__list"); if (!list.inert || getComputedStyle(list).visibility !== "hidden" || $(".where")?.checkVisibility()) T.say("the left column is not hidden at rest"); }
      const ways = ["the button", "Escape", "the browser"];
      for (const [i, s] of sections.entries()) {
        const where = `section ${s.id}`; scrollTo(0, i % 2 ? 1500 : 4000); await T.until(() => column || $(".where__now")); await T.frame(); const y = scrollY;
        await reveal();
        const all = $$(column ? ".toc a" : ".where__list > a"), a = all[i];
        if (all.length !== sections.length) { T.say(`the list has ${all.length} of ${sections.length} sections`); break; }
        if (i === 0) { T.look(column ? ".contents" : ".topbar", "the list of sections"); const v = (column ? $(".contents") : $(".where__list")).getBoundingClientRect(); if (v.bottom > innerHeight + 1) T.say("the list of sections goes below the window"); }
        a.scrollIntoView({ block: "nearest" }); await T.press(a, where); T.count("sections");
        if ($(".where__list")) T.say("the list of sections stays open after a press", where);
        await T.arrived(s.level === 3 ? `s${s.id}` : s.id, where);
        if (!one) { T.about(undefined, where); const lit = T.passages.find((x) => x.id === T.lit()[0]); if (lit && lit.section !== s.id) T.say(`the lit passage is ${lit.id}, in another section`, where); }
        if (column && T.squash($(".here__name").textContent) !== T.squash($(`#h-${CSS.escape(s.id)} > span:last-child`).textContent)) T.say(`the left column says ${$(".here__name").textContent}`, where);
        await T.back(y, ways[i % 3], where);
      }
      if (!column) return;
      // The left column names the section in sight, also while a passage is held elsewhere and while the pane is closed.
      for (const state of ["held", "closed"]) {
        await T.hold("2.3", 0.4); if (state === "closed") await T.press($(".pane__close"), "Close");
        T.put(document.getElementById("p-6.4"), 0.2); await T.after(); await T.frame(); T.count("states of the left column");
        if (T.squash($(".here__name").textContent) !== T.squash(sections.find((s) => s.id === "6").title)) T.say(`the left column says ${$(".here__name").textContent} at Section 6`, `the pane is ${state}`);
        if (state === "closed") await T.press($(".pane-open"), "Notes"); else await T.key("Escape");
      }
      for (const [i, topic] of [...new Set(T.passages.map((x) => x.topic).filter(Boolean))].entries()) {
        const its = T.passages.filter((x) => x.topic === topic).map((x) => x.id), row = () => $(`.topics__row[data-topic="${topic}"]`);
        if (T.held()) { await T.key("Escape"); await T.key("Escape"); } scrollTo(0, 60); await T.after(); scrollTo(0, 0); await T.after(); await T.until(() => T.lit()[0] === "abstract"); await reveal();
        const order = its.filter((x) => x !== "abstract").concat(its.includes("abstract") ? ["abstract"] : []);
        for (const [k, id] of order.entries()) {
          const where = `topic ${topic}, press ${k + 1}`; row().scrollIntoView({ block: "nearest" }); await T.press(row(), where); await T.frame(); T.count("steps through topics"); T.about(id, where);
          T.inSight(T.top(id), "the passage is", where);
          if (T.squash($(".topics__n", row()).textContent) !== `${its.indexOf(id) + 1} of ${its.length}`) T.say(`the row says ${$(".topics__n", row()).textContent}`, where);
        }
        if (i === 0) T.look(".contents", "the topics");
      }
      if ($$(".topics__row").length !== new Set(T.passages.map((x) => x.topic).filter(Boolean)).size) T.say("the list does not have every topic");
    }, { column, sections: sections.map(({ id, level, title }) => ({ id, level, title: title.replace(/<[^>]+>/g, "") })) });
  },
  /** Auto select: from the top to the end every passage is lit in its turn, one at a time, in sight, and the pane always has something to say. */
  async follow(p, { one, w, h }) {
    if (one) return;
    await p.evaluate(async () => {
      const { T } = window, { $ } = T, met = [], end = () => document.documentElement.scrollHeight - innerHeight;
      for (let y = 0; ; y = Math.min(end(), y + (end() - y < 1.2 * innerHeight ? 24 : 60))) {
        scrollTo({ top: y, behavior: "instant" }); await T.after(); T.count("places on the way down");
        T.about(undefined, `at ${Math.round(y / 500) * 500} px`);
        const id = T.lit()[0], b = document.getElementById(`p-${id}`)?.getBoundingClientRect();
        if (id && met.at(-1) !== id) met.push(id);
        if (b && (b.bottom < T.bar() || b.top > innerHeight)) T.say("the lit passage is out of sight", id);
        if ($(".mode-switch__side[aria-pressed='true']")?.textContent !== "Auto select") T.say("the pane does not say Auto select", id);
        if (y >= end()) break;
      }
      const all = T.passages.map((x) => x.id), missed = all.filter((x) => !met.includes(x));
      for (const x of missed) T.say("Auto select passes over a passage", x);
      if (met.filter((x) => all.includes(x)).some((x, i, m) => i && all.indexOf(x) < all.indexOf(m[i - 1]))) T.say("Auto select goes back while the page scrolls down");
      T.count("passages followed", new Set(met).size);
    });
    // The wheel does the same, and a held passage stays while the page scrolls under it.
    await p.evaluate(() => scrollTo(0, 0)); await p.mouse.move(w * 0.4, h / 2);
    await p.mouse.wheel(0, 1500); await p.waitForFunction(() => scrollY > 1400); await p.waitForTimeout(60);
    await p.evaluate(async () => { const { T } = window; if (T.lit()[0] === "abstract") T.say("Auto select does not follow the wheel"); await T.hold("2.3", 0.4); scrollBy(0, 2500); await T.frame(); T.about("2.3", "2.3, held while the page scrolls"); await T.press(T.$(".mode-switch__side"), "Auto select"); T.about(undefined, "after Auto select is pressed"); if (T.held()) T.say("the button Auto select does not let go"); await T.press(T.$$(".mode-switch__side")[1], "Manual"); if (!T.held()) T.say("the button Manual does not hold");
      // Escape lets go, and the pane stays on that passage until the page scrolls.
      await T.key("Escape"); await T.hold("2.4", 0.7); await T.frame(); await T.key("Escape"); await T.frame(); if (T.held()) T.say("Escape does not let go"); T.about("2.4", "2.4, after Escape, before the page scrolls"); scrollBy(0, 900); await T.after(); await T.frame(); if (T.lit()[0] === "2.4") T.say("after Escape the pane does not follow the page again"); });
    // The Close button leaves the text alone, where it was, and Notes brings the pane back.
    await p.evaluate(async () => {
      const { T } = window, { $ } = T; if (T.held()) await T.key("Escape"); scrollTo(0, 3000); await T.frame();
      const id = T.lit()[0], at = () => document.getElementById(`p-${id}`).getBoundingClientRect().top, was = at(), y = scrollY;
      await T.press($(".pane__close"), "Close"); await T.frame(); T.count("pane closed and opened");
      if ($(".pane") || T.lit().length) T.say("Close leaves the pane or the lit passage");
      if (Math.abs(at() - was) > 2) T.say(`Close moves the text by ${Math.round(at() - was)} px`);
      if (!$(".pane-open")) return T.say("Close leaves no Notes button");
      T.look("body", "without the pane"); await T.press($(".pane-open"), "Notes"); await T.frame(); T.about(undefined, "after Notes");
      if (Math.abs(at() - was) > 2 || Math.abs(scrollY - y) > 2) T.say("Notes moves the text");
      await T.press($(".pane__close"), "Close"); await T.hold("2.3", 0.4); T.about("2.3", "a press on a passage without the pane");
    });
  },
  /** The keyboard: real keys, as a reader presses them. */
  async keyboard(p, { one, column, full, h }) {
    const press = async (...keys) => { for (const k of keys) await p.keyboard.press(k); }, say = (what, where) => p.evaluate(([a, b]) => window.T.say(a, b), [what, where]);
    const soon = (f, x) => p.waitForFunction(f, x, { timeout: 1200, polling: 10 }).catch(() => undefined), tabIs = (t) => soon((t) => document.querySelector(".pane")?.dataset.tab === t, t), free = () => soon(() => !window.T.held());
    const now = () => p.evaluate(() => { const { T } = window, a = document.activeElement; return { lit: T.lit()[0], held: T.held(), focus: a?.closest(".pane") ? (a.id || a.className) : a?.className ?? "", tab: document.querySelector(".pane")?.dataset.tab }; });
    // Every passage by j, back by k, and by the arrow keys. Its beginning is in sight each time.
    await p.evaluate(async () => {
      const { T } = window, all = T.passages.map((x) => x.id);
      for (const [key, list] of [["j", all.slice(1)], ["k", all.slice(0, -1).reverse()], ["ArrowRight", all.slice(1, 6)], ["ArrowLeft", all.slice(0, 5).reverse()]]) for (const id of list) { await T.key(key); await T.still(); T.count("steps by keys"); T.about(id, `${id}, by ${key}`); T.inSight(T.top(id), "a step by keys leaves the passage", `${id}, by ${key}`); }
      if (T.one) await T.close(); else await T.key("Escape");
    });
    // 1 to 3 choose the tab.
    await p.evaluate(() => window.T.hold("3.1", 0.3));
    for (const [k, t] of [["2", "replies"], ["3", "sources"], ["1", "context"]]) { await press(k); await tabIs(t); const x = await now(); if (x.tab !== t) await say(`the key ${k} shows ${x.tab} and not ${t}`); }
    // Enter on a count, a number or a citation: the focus goes into the pane, and Escape gives it back.
    for (const s of ["#p-2\\.8 .count", one ? "#p-3\\.1 .count" : "#p-3\\.1 .blk__n", ".text .ref--cite"]) {
      await p.evaluate(async () => { const { T } = window; if (T.held()) { if (T.one) await T.close(); else { await T.key("Escape"); } } });
      const words = await p.evaluate((s) => { const el = document.querySelector(s); window.T.put(el, 0.7); el.focus({ preventScroll: true }); return el.textContent; }, s), y = await p.evaluate(() => scrollY);
      await press("Enter"); await soon(() => document.activeElement?.id === "notes");
      const x = await now(); await p.evaluate(() => window.T.count("opened by Enter"));
      if (x.focus !== "notes") await say("after Enter the focus is not in the pane", `“${words}”, but on ${x.focus || "the page"}`);
      await p.evaluate(async ([s, words]) => { await window.T.still(); window.T.inSight(document.querySelector(s).getClientRects()[0], "after Enter the pressed words are", `“${words}”`); }, [s, words]);
      const room = await p.evaluate(() => { const b = document.querySelector(".pane__body"); b.scrollTop = 0; return b.scrollHeight - b.clientHeight; }), stood = await p.evaluate(() => scrollY);
      await press("PageDown"); await p.waitForTimeout(150);
      if (await p.evaluate(() => scrollY) !== stood) await say("Page Down moves the paper while the focus is in the pane", `“${words}”`); else if (room > 20 && !(await p.evaluate(() => document.querySelector(".pane__body").scrollTop))) await say("Page Down does not move the pane", `“${words}”`);
      await press("Escape"); await free(); await p.waitForTimeout(60);
      const back = await p.evaluate((s) => ({ on: document.activeElement === document.querySelector(s), held: !!window.T.held(), y: scrollY }), s);
      if (!back.on) await say("Escape does not give the focus back", `“${words}”`); if (back.held) await say("Escape does not return to Auto select", `“${words}”`); if (Math.abs(back.y - y) > 1) await say(`Escape leaves the page ${Math.round(back.y - y)} px from where it was`, `“${words}”`);
    }
    // Escape lets go wherever the focus is after a press with the mouse or the finger.
    for (const [what, s] of [["a tab", "#tab-sources"], ["a square", ".ev-sq:not([aria-current])"], ["an arrow of the replies", ".ev-steps button"], ["the place name", ".pane__place"]]) {
      await p.evaluate(async (square) => { const { T } = window; if (T.held()) { if (T.one) await T.close(); else { document.activeElement?.blur(); await T.key("Escape"); } } await T.hold("3.1", 0.3); await T.tab(square ? "replies" : "context"); if (square) await T.replies("3.1"); }, /ev-/.test(s));
      const el = p.locator(`.pane ${s}`).first(); if (one) await el.tap(); else await el.click();
      await p.waitForTimeout(40); await press("Escape"); await free(); await p.evaluate(() => window.T.count("Escape after a press"));
      if ((await now()).held) await say("Escape does nothing after a press in the pane", what);
    }
    // The tabs by the arrow keys. A passage with all three has them in a circle.
    await p.evaluate(async () => { const { T } = window; document.activeElement?.blur(); if (T.held()) { if (T.one) await T.close(); else await T.key("Escape"); } await T.hold("3.1", 0.3); await T.tab("context"); document.querySelector("#tab-context").focus(); });
    for (const [k, t] of [["ArrowRight", "replies"], ["ArrowRight", "sources"], ["ArrowRight", "context"], ["ArrowLeft", "sources"], ["Home", "context"], ["End", "sources"]]) { await press(k); await tabIs(t); const x = await now(); if (x.tab !== t || x.focus !== `tab-${t}` || x.held !== "3.1") await say(`${k} on the tabs leads to ${x.tab}, with the focus on ${x.focus}, at ${x.held}`); await p.evaluate(() => window.T.count("arrow keys on the tabs")); }
    // Tab through the page: the focus is always on something that is drawn, in sight and named, and never in the list that is hidden.
    await p.evaluate(async () => { const { T } = window; document.activeElement?.blur(); if (T.one) await T.close(); });
    await p.evaluate(async () => { scrollTo(0, 0); await window.T.frame(); document.body.tabIndex = -1; document.body.focus(); document.body.removeAttribute("tabindex"); });
    const seen = new Set();
    for (let i = 0; i < (full ? 400 : 30); i++) {
      await press("Tab");
      const x = await p.evaluate(() => {
        const { T } = window, a = document.activeElement; if (!a || a === document.body) return null;
        const b = a.getClientRects()[0], name = a.getAttribute("aria-label") || T.squash(a.textContent) || a.querySelector("img")?.alt, where = `${(name ?? "").slice(0, 40)} (${a.className || a.tagName})`, hidden = a.closest(".contents__list") && !a.closest(".contents[data-reveal]");
        if (!b || !a.checkVisibility({ visibilityProperty: true, opacityProperty: true }) || hidden) T.say("Tab reaches something hidden", where); else if (!a.matches(".topbar *, .skip-link, .contents *, .pane *") && (b.bottom < T.bar() || b.top > T.foot())) T.say("Tab reaches something out of sight", where);
        if (!name) T.say("a control has no name", where);
        T.count("stops of Tab"); const all = (window.__stops ??= new Set()), again = all.has(a); all.add(a); return again;
      });
      if (x || x === null) break;
    }
    if (column) await p.evaluate(async () => {
      const { T } = window, { $ } = T; document.activeElement?.blur(); await T.tick(); document.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true })); await T.tick();
      const list = $(".contents__list"); if ($(".contents[data-reveal]")) return T.say("the left column stays open when the focus leaves it");
      const a = $("a", list); a.focus(); if (document.activeElement === a) T.say("the hidden list of the left column takes the focus");
    });
    // A control that is only a picture says what it is when it is pointed at.
    await p.evaluate(async () => { const { T } = window; await T.hold("3.1", 0.3); for (const t of ["context", "replies"]) { await T.tab(t); if (t === "replies") await T.replies("3.1"); for (const el of T.$$("a, button, [role='slider']")) { if (!el.checkVisibility({ visibilityProperty: true })) continue; T.count("names of controls"); const words = T.squash(el.innerText), name = el.getAttribute("aria-label") || words || el.querySelector("img")?.alt; if (!name) T.say("a control has no name", el.className); else if (!words && !el.title && !el.matches(".ev-sq, [role='slider']")) T.say("a control has neither words nor a tip", name); } } });
  },
  /** The sheet is pulled down with a finger, and real taps do what the presses above do. */
  async sheet(p, { one, h }) {
    if (!one) return;
    const cdp = await p.context().newCDPSession(p), say = (what, where) => p.evaluate(([a, b]) => window.T.say(a, b), [what, where]);
    for (const [name, part, far] of [["its upper edge", ".pane__top", 160], ["a tab", "#tab-replies", 160], ["its upper edge, a short way", ".pane__top", 30]]) {
      const before = await p.evaluate(() => { const { T } = window; T.put(T.words("2.8").el, 0.75); return scrollY; }), w = await p.evaluate(() => { const b = window.T.words("2.8").box; return [b.left + 20, b.top + b.height / 2]; });
      await p.touchscreen.tap(...w); await p.waitForSelector(".pane", { timeout: 1500 }).catch(() => say("a tap on a passage opens no sheet")); await p.evaluate(() => window.T.still());
      await p.evaluate(() => window.T.inSight(window.T.words("2.8").box, "after a tap the pressed words are", "2.8"));
      const b = await p.locator(part).boundingBox(), x = b.x + (part === ".pane__top" ? b.width * 0.75 : b.width / 2), from = b.y + b.height / 2, touch = (type, y) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: y ? [{ x, y }] : [] });
      await touch("touchStart", from); for (let k = 1; k < 9; k++) { await touch("touchMove", from + (k * far) / 8); await p.waitForTimeout(far < 50 ? 40 : 12); } await touch("touchEnd"); await p.waitForTimeout(120);
      const open = await p.locator(".pane").count(), y = await p.evaluate(() => { window.T.count("sheets pulled down"); return scrollY; });
      if (far > 50 && open) await say(`pulling the sheet down by ${name} does not close it`); if (far > 50 && !open && Math.abs(y - before) > 1) await say(`after the sheet is pulled down the page is ${Math.round(y - before)} px from where it was`, name);
      if (far < 50 && !open) await say("a slow pull of 30 px closes the sheet"); if (far < 50 && open && await p.evaluate(() => { const b = document.querySelector(".pane").getBoundingClientRect(); return Math.abs(b.bottom - innerHeight) > 1; })) await say("the sheet does not go back after a short pull");
      if (open) await p.evaluate(() => window.T.close());
    }
    // A page that the reader has scrolled with the sheet open stays where it is when the sheet closes.
    await p.evaluate(async (h) => { const { T } = window; await T.hold("2.8", 0.8); scrollBy(0, h * 0.6); await T.frame(); const y = scrollY; await T.close(); await T.frame(); if (Math.abs(scrollY - y) > 1) T.say(`closing the sheet moves a page that was scrolled since by ${Math.round(scrollY - y)} px`); }, h);
  },
  /** The place: an address opens at it, a reload keeps it, a turned device keeps it, and the figures do not move it as they arrive. */
  async place(p, { one, touch, w, h, full, start }) {
    const say = (what, where) => p.evaluate(([a, b]) => window.T.say(a, b), [what, where]), y = () => p.evaluate(() => Math.round(scrollY));
    for (const at of ["1.4", "6.3", "s5.1", "3", "ref.6", "7.4", "7.2?r=data", "6.1?r=sonnet", "3.1?t=sources"].filter((_, i) => full || i % 2)) {
      await start(`#/${at}`); await p.evaluate(async (hash) => {
        const { T } = window, [id, q] = hash.split("?"); T.count("addresses"); await T.until(() => !T.$("[data-waiting]") && document.fonts.status === "loaded", 8000); await T.frame(); await T.arrived(id, `the address #/${hash}`);
        if (/^\d+\.|^ref/.test(id)) { T.about(id, `the address #/${hash}`); if (T.held() !== id) T.say("an address does not hold its passage", hash); }
        if (q?.startsWith("r=")) { await T.replies(`the address #/${hash}`); const c = T.$(".count[data-open]"); if (!c) T.say("an address with replies marks no count", hash); else T.inSight(c.getClientRects()[0], "the count of an address is", hash); }
        if (q === "t=sources" && T.$(".pane").dataset.tab !== "sources") T.say("an address does not open its tab", hash);
      }, at);
    }
    // The addresses of the site before this one, which the paper and letters link to.
    if (full && !one) for (const [old, name] of [["?case=paid-43&way=ordinary"], ["?four=new-40&fourGroup=missing"], ["?heading=paid-01&headingGroup=both"], ["?ask=paid-07"], ["?pay=Phi-4 14B/paid-09"], ["?c=paid-06&m=Qwen3.5 9B&l=fact&q=know"], ["replies?t=labels&l=paid&q=first&w=Ad&c=paid-06"]]) {
      await start(`#/${old}`); await p.evaluate(async (old) => { const { T } = window; T.count("old addresses"); await T.replies(`the old address ${old}`); const id = /(paid|new)-\d+/.exec(old)[0], on = T.$(".ev-sq[aria-current]")?.dataset.id; if (!on?.includes(id)) T.say(`an old address shows ${on}`, old); T.about(undefined, old); T.look(".pane", `the old address ${old}`); }, old, name);
    }
    for (const to of [2400, 5200]) {
      await start(); await p.evaluate((to) => scrollTo(0, to), to); await p.waitForTimeout(320); const was = await y();
      await start(null); await p.waitForTimeout(120); await p.evaluate(() => window.T.count("reloads"));
      if (Math.abs(await y() - was) > 2) await say(`a reload at ${was} px opens the page at ${await y()} px`);
    }
    if (touch) for (const id of ["2.4", "5.4", "6.4"]) {
      await start(`#/${id}`); const at = () => p.evaluate((id) => Math.round(document.getElementById(`p-${id}`).getBoundingClientRect().top), id), was = await at();
      await p.setViewportSize({ width: h, height: w }); await p.waitForTimeout(520); await p.evaluate(() => window.T.count("turns"));
      if (await at() < 0 || await at() > w / 2) await say("turning the device loses the passage", id);
      await p.setViewportSize({ width: w, height: h }); await p.waitForTimeout(520);
      if (Math.abs(await at() - was) > 40) await say(`turning the device back moves the passage by ${await at() - was} px`, id);
    }
    let late = []; const slow = /data\/(study|cases)/; await p.route(slow, (r) => { if (late) late.push(r); else void r.continue(); });
    await start("", false); await p.waitForTimeout(150);
    const at = () => p.evaluate(() => document.getElementById("p-5.2").getBoundingClientRect().top);
    await p.evaluate(() => { document.getElementById("p-5.2").scrollIntoView({ block: "center" }); window.T.count("late figures"); }); await p.waitForTimeout(60);
    const was = await at(), kept = late; late = undefined; if (!kept.length) await say("no figure asked for its data, so the check of late figures read nothing"); for (const r of kept) await r.continue(); await p.waitForFunction(() => window.T.$$(".fig .fg-squares").length > 2).catch(() => undefined); await p.waitForTimeout(150);
    if (Math.abs(await at() - was) > 60) await say(`the text moves by ${Math.round(await at() - was)} px when the figures arrive`);
    await p.unroute(slow);
  },
  /** Dark: by the switch, and by the setting of the device. The colours of every topic and of the replies. */
  async dark(p, { full }) {
    await p.locator(".topbar__scheme").click(); await p.waitForFunction(() => document.documentElement.dataset.theme === "dark", undefined, { timeout: 1500 }).catch(() => p.evaluate(() => window.T.say("the switch to dark mode does nothing")));
    await p.waitForTimeout(300);
    await p.evaluate(async (full) => {
      const { T } = window, { $, one } = T; T.look("body", "dark");
      for (const tab of ["context", "replies", "sources"]) for (const [i, x] of T.passages.entries()) {
        if (!x.tabs.includes(tab) || (!full && i % 9)) continue;
        await T.hold(x.id, 0.3); if (!$(".pane")) continue; if ($(".pane").dataset.tab !== tab) await T.tab(tab); if (tab === "replies") await T.replies(`dark, ${x.id}`);
        T.count("tabs read in the dark"); T.look(".pane", `dark, ${x.id}, ${tab}`); T.look(`#p-${CSS.escape(x.id)}`, `dark, ${x.id} lit`); if (one) await T.close();
      }
    }, full);
  },
  /** With movement allowed, as most readers have it: the steps still arrive, and the sheet still leaves the words in sight. */
  async motion(p, { one, full, start }) {
    if (!full) return;
    await p.emulateMedia({ reducedMotion: "no-preference" }); await start();
    await p.evaluate(async () => {
      const { T } = window; const rest = async () => { let y; for (let same = 0; same < 4; same = y === scrollY ? same + 1 : 0) { y = scrollY; await new Promise((r) => setTimeout(r, 50)); await T.frame(); } };
      if (T.one) for (const [i, id] of ["2.1", "2.8", "3.2", "3.7", "5.2"].entries()) { await T.hold(id, [0.42, 0.52, 0.62, 0.7, 0.8][i]); T.count("steps with movement"); T.inSight(T.words(id).box, "with movement allowed the pressed words are", id); await T.close(); }
      else for (const n of [1, 4, 9]) { for (let i = 0; i < n; i++) { await T.key("j"); await new Promise((r) => setTimeout(r, 25)); } await rest(); T.count("steps with movement"); const id = T.held(); T.about(id); T.inSight(T.top(id), "with movement allowed a step leaves the passage", id); }
    });
    await p.emulateMedia({ reducedMotion: "reduce" });
  },
};
/** What each check has to have done, or it found nothing to press. */
const LEAST = { page: { "passages read": PASSAGES.length }, passages: { "passages held": 3 * PASSAGES.length, "tabs read": PASSAGES.reduce((n, x) => n + x.tabs.length, 0) }, context: { questions: ASKS }, guides: { steps: STEPS }, links: { links: 1, citations: 1, "buttons of figures": 1 }, replies: { "sets of replies": 1, "squares pressed": 20 }, sections: { sections: sections.length }, keyboard: { "steps by keys": 100, "stops of Tab": 20, "names of controls": 50 }, dark: { "tabs read in the dark": 10 }, place: { reloads: 2, addresses: 4 } };

async function size(browser, [name, w, h], share) {
  const found = new Map(), did = {}, one = w <= 896, touch = one, full = FULL.includes(name), column = w >= 1399;
  const add = (what, where) => { if (!found.has(what)) found.set(what, new Set()); if (where) found.get(what).add(where); };
  const page = await browser.newPage({ viewport: { width: w, height: h }, colorScheme: "light", hasTouch: touch, isMobile: touch, reducedMotion: "reduce" });
  page.setDefaultTimeout(6000);
  await page.addInitScript(`window.__look = ${look}; (${hands})(${JSON.stringify({ passages: PASSAGES, one })}); ${process.env.BREAK ? `addEventListener("DOMContentLoaded", () => { ${process.env.BREAK} });` : ""}`);
  // Vite changes the page when somebody saves a file. A check in which that happened is done again.
  let heard = [], touched = false;
  page.on("pageerror", (e) => heard.push(`error: ${e.message}`));
  page.on("console", (m) => { if (/^\[vite\].*(update|reload|connection lost)/i.test(m.text())) touched = true; else if (m.type() === "error" || m.type() === "warning") heard.push(`console: ${m.text().slice(0, 160)}`); });
  page.on("response", (r) => { if (r.status() >= 400) heard.push(`${r.status()} ${r.url()}`); });
  /** Loads the page at an address, or again where it is, and waits for the text, the typefaces and the figures. */
  const start = async (hash = "", whole = true) => {
    if (hash === null) await page.reload({ waitUntil: "domcontentloaded" }); else { await page.goto("about:blank"); await page.goto(SITE + hash, { waitUntil: "domcontentloaded" }); }
    await page.waitForFunction((whole) => document.querySelector(".blk") && document.fonts.status === "loaded" && (!whole || [...document.querySelectorAll(".text .fig .fg")].every((f) => f.children.length)), whole, { timeout: 15000 });
    await page.evaluate(() => window.T.frame());
  };
  const times = {};
  for (const [check, run] of Object.entries(CHECKS)) {
    if (process.env.ONLY && !process.env.ONLY.split(",").includes(check)) continue;
    const from = Date.now();
    for (let turn = 1; turn < 4; turn++) {
      heard = []; touched = false; let broke, late, got = { found: [], did: {} };
      const keep = (x) => { got.found.push(...x.found); for (const [k, v] of Object.entries(x.did)) got.did[k] = (got.did[k] ?? 0) + v; }, fresh = async (...a) => { keep(await page.evaluate(() => window.T?.take() ?? { found: [], did: {} })); await start(...a); };
      try { await start(); await Promise.race([run(page, { one, touch, full, column, w, h, share, start: fresh }), new Promise((_, no) => { late = setTimeout(() => no(new Error("takes more than 90 s")), 90000); })]); } catch (e) { broke = e.message.split("\n").slice(0, 2).join(" "); }
      clearTimeout(late);
      await page.evaluate(() => window.T.take()).then(keep).catch(() => undefined);
      if ((touched || /context was destroyed|navigation/i.test(broke ?? "")) && turn < 3) { console.log(`(${name}: the site changed during “${check}”, which is done again)`); await page.waitForTimeout(800); continue; }
      if (touched) add("the site kept changing, so this check is not to be believed", check);
      if (broke) add(`the check itself stopped: ${broke}`, check);
      for (const x of heard) add(x, check);
      for (const [what, where] of got.found) add(what, where);
      for (const [k, v] of Object.entries(got.did)) did[k] = (did[k] ?? 0) + v;
      const least = { ...LEAST[check], ...(check === "counts" && { "counts pressed": full ? COUNTS : 1 }), ...(check === "follow" && !one && { "passages followed": PASSAGES.length - 5 }) };
      for (const [k, n] of Object.entries(least)) if ((got.did[k] ?? 0) < n) add(`only ${got.did[k] ?? 0} ${k} of at least ${n}`, check);
      break;
    }
    times[check] = Date.now() - from;
  }
  if (process.env.TIMES) console.log(name, JSON.stringify(times));
  await page.close();
  return { name: `${name}, ${w} by ${h}`, found, did };
}

/** The files and works that the page and the notes link to. The site's own files are asked for, and the others need a whole address. */
async function links(browser) {
  const found = new Map(), page = await browser.newPage(); await page.goto(SITE); await page.waitForSelector(".blk");
  const all = [...new Set([...await page.$$eval(".topbar a, .text .cite", (x) => x.map((a) => a.href)), ...PASSAGES.flatMap((x) => [...(context[x.id]?.points ?? []), ...(context[x.id]?.rows ?? [])].flatMap((n) => (n.source ? [new URL(n.source.to, SITE).href] : []))), ...Object.values(works).map((x) => new URL(x.to, SITE).href)])];
  await Promise.all(all.map(async (to) => {
    if (!to.startsWith(new URL(SITE).origin)) { if (!/^https:\/\/[\w.-]+\.\w+(\/|$)/.test(to)) found.set(`not an address: ${to}`, new Set()); return; }
    const r = await page.request.get(to.split("#")[0]); if (!r.ok() || (/\.pdf/.test(to) && !/pdf/.test(r.headers()["content-type"]))) found.set(`${r.status()} ${to}`, new Set());
  }));
  await page.close(); return { name: "files and works", found, did: { "links read": all.length } };
}

// At most four pages at a time, each in its own browser. A page that is finished gives its place to the next size.
const only = process.argv[2], sizes = SIZES.filter(([n]) => !only || n === only), jobs = [...sizes.map((s, i) => (b) => size(b, s, [i, sizes.length])), links], results = [];
if (!sizes.length) { console.log(`no size is called ${only}: ${SIZES.map(([n]) => n).join(", ")}`); process.exit(1); }
await Promise.all(Array.from({ length: Math.min(PAGES, jobs.length) }, async () => { const b = await open(); while (jobs.length) { const i = sizes.length + 1 - jobs.length; results[i] = await jobs.shift()(b).catch((e) => ({ name: "the check itself", found: new Map([[e.message.split("\n").slice(0, 3).join(" "), new Set()]]), did: {} })); } await b.close(); }));
let wrong = 0;
for (const { name, found, did } of results) {
  wrong += found.size;
  console.log(`${name}: ${Object.entries(did).filter(([, v]) => v).map(([k, v]) => `${v} ${k}`).join(", ") || "nothing read"}. ${found.size ? `${found.size} wrong:` : "Nothing wrong."}`);
  for (const [what, where] of [...found].slice(0, 60)) { const all = [...where]; console.log(`  ${what}${all.length ? `: ${all.slice(0, process.env.ALL ? 200 : 4).join("; ")}${all.length > 4 && !process.env.ALL ? ` and ${all.length - 4} more` : ""}` : ""}`); }
}
console.log(`${Math.round((Date.now() - began) / 1000)} s`);
process.exitCode = wrong ? 1 : 0;
