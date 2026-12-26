// Presses every control of every page at one window size and prints what is wrong: errors, failed requests, a page that scrolls sideways,
// text over text, text outside its box or cut off, text under 13 px, and a bar whose count is not the count on the page that it opens.
//   node tools/check.mjs <width> <height> [dark]
import { readFileSync } from "node:fs";
import { open, SITE } from "./browser.mjs";

const [w, h] = process.argv.slice(2, 4).map(Number), dark = process.argv[4] === "dark";
const study = JSON.parse(readFileSync(new URL("../public/data/study.json", import.meta.url), "utf8"));
const b = await open(), found = new Map(), touch = w < 500;
let pressed = 0, looked = 0, links = 0;
const say = (where, what) => { const k = what.replace(/after “[^”]*”: /, ""); if (!found.has(k)) found.set(k, `${where}  ${what}`); };

async function start(where, hash, { folded, ...rest } = {}) {
  const more = { folded }, page = await b.newPage({ viewport: { width: w, height: h }, colorScheme: dark ? "dark" : "light", hasTouch: touch, isMobile: touch, reducedMotion: "reduce", ...rest });
  page.on("pageerror", (e) => say(where, `error: ${e.message}`));
  page.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") say(where, `console: ${m.text().slice(0, 160)}`); });
  page.on("response", (r) => { if (r.status() >= 400) say(where, `${r.status()} ${r.url()}`); });
  // The further results are open, except where the fold itself is checked.
  if (!more.folded) await page.addInitScript(() => { try { sessionStorage.setItem("further", "1"); } catch { /* the empty page has none */ } });
  const go = async (to = hash) => { await page.goto("about:blank"); await page.goto(SITE + to); await page.waitForSelector("main h1"); await page.waitForTimeout(500); };
  await go();
  return { page, go };
}

/** What is wrong with the page as it stands. */
async function look(page, where, after = "") {
  looked++;
  const bad = await page.evaluate(() => {
    const out = [], over = document.documentElement.scrollWidth - innerWidth, short = (s) => s.trim().replace(/\s+/g, " ").slice(0, 44);
    if (over > 1) out.push(`scrolls sideways by ${over} px`);
    const root = document.querySelector("dialog[open]") ?? document.body, texts = [], it = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    while (it.nextNode()) {
      const t = it.currentNode, el = t.parentElement;
      if (!t.data.trim() || el.closest("noscript, script, style, .visually-hidden, .skip-link, #skips") || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
      const px = parseFloat(getComputedStyle(el).fontSize);
      if (px < 12.95) out.push(`${px.toFixed(1)} px: ${short(t.data)}`);
      const r = document.createRange(); r.selectNodeContents(t);
      // The part that a scrolling box shows.
      let clip = { left: -1e6, top: -1e6, right: 1e6, bottom: 1e6 }, layer = null, box = null;
      for (let p = el; p && p !== document.documentElement; p = p.parentElement) {
        const s = getComputedStyle(p), q = p.getBoundingClientRect();
        if (!layer && (p.matches("[role=listbox], [role=menu], .tip, .topbar, dialog"))) layer = p;
        // Text in a box that scrolls may stand outside what is shown of it.
        if (box === null && s.display !== "inline") { if (/auto|scroll/.test(s.overflowX + s.overflowY)) box = false; else if (parseFloat(s.borderRightWidth) > 0 && parseFloat(s.borderLeftWidth) > 0) box = p; }
        if (/auto|scroll/.test(s.overflowX + s.overflowY)) clip = { left: Math.max(clip.left, q.left), top: Math.max(clip.top, q.top), right: Math.min(clip.right, q.right), bottom: Math.min(clip.bottom, q.bottom) };
        else if (/hidden|clip/.test(s.overflowX + s.overflowY) && p !== document.body) for (const c of r.getClientRects()) if (c.width > 1 && (c.right > q.right + 1.5 || c.left < q.left - 1.5 || c.bottom > q.bottom + 2 || c.top < q.top - 2) && c.bottom <= clip.bottom + 1 && c.top >= clip.top - 1) out.push(`cut off: ${short(t.data)}`);
      }
      const edge = box ? box.getBoundingClientRect() : undefined;
      for (const c of r.getClientRects()) {
        if (c.width < 1.5) continue;
        if (edge && (c.right > edge.right + 1 || c.left < edge.left - 1 || c.bottom - 4 > edge.bottom || c.top + 4 < edge.top)) out.push(`outside its box: ${short(t.data)}`);
        const x = { left: Math.max(c.left, clip.left), top: Math.max(c.top, clip.top) + c.height * 0.2, right: Math.min(c.right, clip.right), bottom: Math.min(c.bottom, clip.bottom) - c.height * 0.2 };
        if (x.right - x.left > 1 && x.bottom - x.top > 1) texts.push({ ...x, layer, t, say: short(t.data) });
      }
    }
    texts.sort((a, b) => a.top - b.top);
    for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length && texts[j].top < texts[i].bottom; j++) {
      const a = texts[i], c = texts[j];
      if (a.t !== c.t && a.layer === c.layer && Math.min(a.right, c.right) - Math.max(a.left, c.left) > 1.5 && Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top) > 1.5) out.push(`text over text: “${a.say}” and “${c.say}”`);
    }
    return [...new Set(out)];
  });
  for (const x of bad) say(where, `${after}${x}`);
}
const settled = (page, ms = 60) => page.waitForTimeout(ms);
const count = (text) => /(\d[\d,]*) of (\d[\d,]*)/.exec(text ?? "")?.[0];

/** The first screen: every case with every way, and the count beside a way is the number of coloured cells. */
async function opening() {
  const where = "first screen", { page } = await start(where, "#/");
  let set = "";
  const both = async () => {
  const ways = await page.$$eval(".way:enabled", (x) => x.length), cells = await page.$$eval(".sixty .cell", (x) => x.length);
  if (ways !== (set ? 3 : 8) || cells !== (set ? study.fresh : study.cases).length) say(where, `${set}${ways} ways and ${cells} cells`);
  for (let i = 0; i < ways; i++) {
    await page.locator(".way:enabled").nth(i).click(); pressed++; await settled(page, 120);
    const [told, blank, value] = await page.evaluate(() => [document.querySelectorAll('.sixty [data-code="m"]').length, document.querySelectorAll('.sixty [data-code="s"]').length, document.querySelector(".way[aria-checked=true] .way__value").textContent]);
    if (count(value) !== `${told} of ${told + blank}`) say(where, `the way says ${value}, the cells ${told} of ${told + blank}`);
    for (let c = 0; c < cells; c++) {
      await page.evaluate((c) => document.querySelectorAll(".sixty .cell")[c].click(), c); pressed++;
      await page.waitForFunction((c) => document.querySelector(".cases__at").textContent.startsWith(`Case ${c + 1} `) && document.querySelector('.exhibit__out [data-who="assistant"]'), c, { timeout: 4000 }).catch(() => say(where, `no reply for case ${c + 1}`));
      const [code, does] = await page.evaluate((c) => [document.querySelectorAll(".sixty .cell")[c].dataset.code, document.querySelector('.exhibit__out [data-who="assistant"] .does')?.dataset.code], c);
      if (code !== does) say(where, `case ${c + 1}: the cell says ${code}, the reply ${does}`);
      if (c % 3 === i % 3) await look(page, where, `${set}way ${i + 1}, case ${c + 1}: `);
    }
  }
  };
  await both();
  if (study.fresh.length) { set = "new cases, "; await page.locator(".exhibit__head [role=radio]").nth(1).click(); pressed++; await settled(page, 300); await both(); }
  await page.close();
}

/** Each of the four questions leads to its own charts, and the further results open and stay open after a visit to the replies. */
async function questions() {
  const where = "four questions", { page } = await start(where, "#/", { folded: true });
  const cards = await page.$$eval(".overview li", (x) => x.map((c) => c.querySelector("h3").innerText)), parts = await page.$$eval(".part > h2", (x) => x.map((h) => h.innerText));
  if (cards.length !== 4 || cards.join() !== parts.join()) say(where, `${cards.length} cards and ${parts.length} parts, or their words differ`);
  for (let i = 0; i < cards.length; i++) {
    await page.locator(".overview__on").nth(i).click(); pressed++; await settled(page, 250);
    const [top, bar] = await page.evaluate((i) => [document.querySelectorAll(".part")[i].getBoundingClientRect().top, document.querySelector(".topbar").getBoundingClientRect().height], i);
    if (Math.abs(top - bar) > 24) say(where, `question ${i + 1} lands ${Math.round(top - bar)} px from the bar`);
    await look(page, where, `at question ${i + 1}: `);
  }
  const more = page.locator(".further > summary"), open = () => page.evaluate(() => document.querySelector(".further").open);
  if (await open()) say(where, "the further results are open at first");
  await more.click(); pressed++; await settled(page, 200); await look(page, where, "with the further results: ");
  if (!(await open())) say(where, "the further results do not open");
  await page.locator(".further a.bars__cell").first().click(); await page.waitForSelector(".replies"); await page.goBack(); await page.waitForSelector(".further"); await settled(page, 300);
  if (!(await open())) say(where, "the further results are closed after a visit to the replies");
  await page.close();
}

/** The conversations with open-weight models: every label, question and model for one case, then every case in turn. */
async function conversations() {
  const where = "conversations", { page } = await start(where, "#/");
  const scene = page.locator(".scene");
  const all = async (after) => {
    for (const l of await scene.locator(".labels [role=radio]:enabled").all()) {
      await l.click(); pressed++; await settled(page, 40); await look(page, where, after);
      for (const q of await scene.locator(".ask:enabled").all()) { await q.click(); pressed++; await settled(page, 40); await look(page, where, after); }
    }
  };
  if (w > 896) for (const m of await scene.locator(".scene__foot [role=radio]").all()) { await m.click(); pressed++; await all(`${await m.textContent()}: `); }
  for (let i = 0; i < study.cases.length; i++) {
    await scene.locator(".cases button").nth(1).click(); pressed++; await settled(page, 70);
    const asks = await scene.locator(".ask:enabled").all(); if (asks.length) { await asks[i % asks.length].click(); pressed++; await settled(page, 40); }
    await look(page, where, `after ${i + 1} cases: `);
  }
  await page.close();
}

/** Every bar opens the replies that it counts. The bars are checked in `of` groups. */
async function bars(k, of) {
  const where = "bars", { page, go } = await start(where, "#/");
  const list = await page.$$eval("a.bars__cell", (a) => a.map((x) => [x.getAttribute("href"), x.getAttribute("aria-label")]));
  if (!list.length) say(where, "no bars");
  for (const [i, [href, label]] of list.entries()) {
    if (Math.floor((i * of) / list.length) !== k) continue;
    links++;
    if (i % 12 === 0) { const a = page.locator("a.bars__cell").nth(i); await a.scrollIntoViewIfNeeded(); if (!touch) { await a.hover(); await settled(page, 60); await look(page, where, "with its note: "); } await a.click(); await page.waitForSelector(".replies"); await settled(page, 200); }
    else await go(href);
    const shown = await page.evaluate(() => ["[data-on] .grid__count", ".replies__says"].map((s) => document.querySelector(s)?.textContent ?? "").join(" / ") + " / " + (document.querySelector(".grid .choice__now") ? "" : ""));
    const wanted = count(label);
    const inAll = shown.includes(wanted) || (touch && await page.evaluate((x) => { document.querySelector(".grid .choice__now")?.click(); return new Promise((r) => setTimeout(() => r([...document.querySelectorAll("[role=option]")].some((o) => o.textContent.includes(x))), 60)); }, wanted));
    if (!inAll) say(where, `${label} opens a page that says ${shown}`);
    if (i % 12 === 0) { await look(page, where); if (!touch) { await page.locator(".wayback").click().catch(() => say(where, "no way back")); await page.waitForSelector(".opening"); await settled(page, 300); const y = await page.evaluate((n) => { const r = document.querySelectorAll("a.bars__cell")[n].getBoundingClientRect(); return r.top > 0 && r.bottom < innerHeight; }, i); if (!y) say(where, `Back does not show the bar that was pressed: ${label}`); } }
    if (page.url().includes("replies")) await go("#/");
  }
  await page.close();
}

/** Open related results from the bibliography with the rest of the results initially closed. */
async function studies() {
  const where = "related studies", { page } = await start(where, "#/", { folded: true });
  // Focus must follow the jump, stay clear of the fixed header and come back to the same citation.
  const focused = (element) => element.evaluate((el) => {
    const box = el.getBoundingClientRect(), bar = document.querySelector(".topbar").getBoundingClientRect();
    return document.activeElement === el && box.height > 0 && box.top >= bar.bottom - 1 && box.bottom <= innerHeight + 1;
  });
  const jumps = page.locator(".studies__jump"), visited = new Set();
  for (const jump of await jumps.all()) {
    const id = await jump.getAttribute("aria-controls");
    visited.add(id);
    await jump.focus();
    await jump.press("Enter"); pressed++;
    const back = page.locator("#" + id + " .step__return");
    await back.waitFor({ timeout: 4000 });
    await settled(page, 300);
    if (!(await focused(page.locator("#" + id + "-h")))) say(where, "did not reach " + id);
    if (await page.locator(".step__return").count() !== 1) say(where, "multiple return controls");
    if (await back.getAttribute("aria-controls") !== await jump.getAttribute("id")) say(where, "return goes to a different study");
    if (id === "heading-pairs") {
      const target = await jump.getAttribute("id"), params = new URLSearchParams(page.url().split("?")[1]);
      const paid = target === "study-paid-01", expected = paid ? "paid-01" : target === "study-paid-34" ? "paid-34" : "paid-04";
      if (await page.locator("#heading-pairs .side__id").innerText().then((s) => !s.startsWith(expected)) || paid !== (params.get("headingRule") === "paid")) say(where, "incorrect rule or example for " + target);
    }
    await look(page, where, "at " + id + ": ");
    // Each route must also survive a visit to an individual conversation and Back.
    const link = page.locator("#" + id + (id === "heading-pairs" ? " .side__card a" : " .shown a")).first();
    await link.click({ timeout: 5000 }); pressed++;
    await page.locator(".panel .does").first().waitFor({ timeout: 5000 });
    await page.goBack();
    await back.waitFor({ timeout: 5000 });
    await back.click(); pressed++;
    await settled(page, 150);
    if (!(await focused(jump)) || await page.locator(".step__return").count()) say(where, "lost the citation after " + id);
  }
  for (const id of ["meaning", "heading-pairs"]) {
    if (await page.locator("#" + id).count() && !visited.has(id)) say(where, "no way to " + id);
  }
  await page.close();
}

/** Open the README's comparisons, including on phones without a grid. */
async function sentences() {
  const where = "sentence pairs", { page, go } = await start(where, "#/?four=new-40&fourGroup=missing", { folded: true });
  const side = page.locator("#sentence .side"), filters = side.locator(".side__groups [role=radio]");
  const arrivedAt = async (panel) => panel.locator(".side__head h3").evaluate((h) => {
    const r = h.getBoundingClientRect();
    return document.activeElement === h && r.top >= document.querySelector(".topbar").getBoundingClientRect().bottom - 1 && r.bottom <= innerHeight;
  });
  const results = async () => {
    await side.locator(".side__card .does").last().waitFor({ timeout: 5000 });
    return side.locator(".side__card .does").evaluateAll((els) => els.map((x) => x.dataset.code).join(""));
  };
  if (!await arrivedAt(side) || await results() !== "soss" || !await side.locator(".side__excluded").count()) say(where, "missing-name link lost its case or context");
  if (await side.locator(".side__steps > button.control:disabled").count() !== 2) say(where, "the only unpaired case can advance");
  const reply = side.locator(".side__card a").nth(1);
  await reply.scrollIntoViewIfNeeded();
  const y = await page.evaluate(() => scrollY);
  await reply.click(); pressed++;
  await page.locator(".panel .does").first().waitFor({ timeout: 5000 });
  await page.goBack();
  await side.locator(".side__excluded").waitFor({ timeout: 5000 });
  await settled(page, 400);
  if (Math.abs(await page.evaluate(() => scrollY) - y) > 2 || await results() !== "soss") say(where, "Back lost the selected reply or position");
  for (const [key, codes, n] of [["without", "sm", 29], ["with", "ms", 6]]) {
    await go("#/?fourGroup=" + key);
    if (!await arrivedAt(side) || !(await results()).startsWith(codes)) say(where, "incorrect arrival for " + key);
    const current = side.locator(".side__steps .choice__now");
    if (!(await current.innerText()).includes("1 of " + n)) say(where, "incorrect total for " + key);
    await current.click(); pressed++;
    await page.keyboard.press("End"); await page.keyboard.press("Enter"); pressed += 2;
    if (!(await current.innerText()).includes(n + " of " + n) || !(await results()).startsWith(codes)) say(where, "incorrect last case for " + key);
    await side.locator(".side__steps > button.control").last().click(); pressed++;
    if (!(await current.innerText()).includes("1 of " + n) || !(await results()).startsWith(codes)) say(where, "incorrect wrap for " + key);
  }
  const outcomes = ["", "sm", "ms", "mm", "ss", "so"];
  if (await filters.count() !== outcomes.length) say(where, "missing comparison controls");
  for (const [i, filter] of (await filters.all()).entries()) {
    await filter.click(); pressed++;
    if (!(await results()).startsWith(outcomes[i])) say(where, "wrong case for " + await filter.textContent());
    await look(page, where, "after filter " + i + ": ");
  }
  // An address can contain several choices. Reopen the one the reader last made.
  await page.locator("#study-paid-01").click(); pressed++;
  await filters.nth(1).click(); pressed++;
  await go(new URL(page.url()).hash);
  if (!await arrivedAt(side) || !(await results()).startsWith("sm")) say(where, "lost the sentence comparison after a heading choice");
  await page.locator("#study-paid-34").click(); pressed++;
  await go(new URL(page.url()).hash);
  if (!await arrivedAt(page.locator("#heading-pairs"))) say(where, "a sentence selection hid the cited heading comparison");
  await page.locator("#conversations .scene__chat .cases button").last().click(); pressed++;
  await go(new URL(page.url()).hash);
  if (!await page.locator("#conversations-h").evaluate((h) => h.getBoundingClientRect().top > 0 && h.getBoundingClientRect().bottom < innerHeight)) say(where, "lost the selected conversation");
  await page.close();
}


/** A reader following a heading link should know when the two replies are still on their way. */
async function loadingHeadings() {
  const where = "heading replies", { page, go } = await start(where, "#/", { folded: true });
  const side = page.locator("#heading-pairs");
  const { promise: wait, resolve: release } = Promise.withResolvers();
  await page.route("**/data/cases/paid-21.json", async (route) => { await wait; await route.continue(); });
  try {
    await go("#/?heading=paid-21&headingGroup=missing");
    await side.locator(".side__excluded").waitFor({ timeout: 5000 });
    if (await side.locator(".side__cards").getAttribute("aria-busy") !== "true" ||
        !await side.getByRole('status').filter({ hasText: /^Loading$/ }).isVisible()) say(where, "no loading status while the hotel replies are pending");
    if (await side.locator(".side__card .does").count()) say(where, "another case was scored while the hotel replies were pending");
  } finally { release(); }
  await side.locator(".side__card .does").last().waitFor({ timeout: 5000 });
  if (await side.locator(".side__cards").getAttribute("aria-busy") === "true" || await side.getByText("Loading", { exact: true }).count()) say(where, "still loading after the replies arrived");
  if (await side.locator(".side__card .does").evaluateAll((els) => els.map((x) => x.dataset.code).join("")) !== "os") say(where, "incorrect hotel replies");
  await page.close();
}

/** The replies to one case side by side: every case in turn, and the result under each reply is the letter that is counted. */
async function sides() {
  const where = "side by side", { page } = await start(where, "#/"), codes = (t, m, key) => study.tests.find((x) => x.id === t)?.codes[m]?.[key] ?? "";
  for (const id of await page.$$eval(".step:has(.side)", (x) => x.map((s) => s.id))) {
    const step = page.locator(`#${id}`), all = id === "sentence" ? study.cases.length + study.fresh.length : study.cases.length;
    await step.locator(".side").scrollIntoViewIfNeeded();
    const compare = async () => {
      const cards = await step.locator(".side__card").evaluateAll((x) => x.map((c) => [c.querySelector("a").getAttribute("href"), c.querySelector(".does")?.dataset.code]));
      for (const [href, does] of cards) {
        const q = new URLSearchParams(href.split("?")[1]), t = q.get("t"), of = t === "new" ? study.fresh : study.cases, code = codes(t, q.get("m"), `${q.get("l")}/${q.get("q") ?? "first"}`)[of.findIndex((c) => c.id === q.get("c"))];
        if (code !== does) say(where, `${id}: ${href} counts as ${code}, and the text under it as ${does}`);
      }
    };
    // The replies of the other models, where there are any: every case of each. The step ends at the first model again.
    const models = await step.locator(".side__head [role=radio]").count();
    for (let m = models - 1; m >= 0; m--) {
      await step.locator(".side__head [role=radio]").nth(m).click(); pressed++; await settled(page, 150); await compare(); await look(page, where, `model ${m + 1}: `);
      const cases = Number((await step.locator(".side__steps span").textContent()).match(/of (\d+)/)[1]);
      // A one-case model has already been checked above. Neither arrow should advance it.
      if (cases === 1) {
        if (await step.locator(".side__steps > button.control:disabled").count() !== 2) say(where, "single case has an active arrow");
      } else if (m) for (let i = 0; i < cases; i++) { await step.locator(".side__steps > button.control").last().click(); pressed++; await settled(page, 60); await compare(); }
    }
    const single = await step.locator(".side__steps > button.control:disabled").count() === 2;
    if (single) {
      if (!(await step.locator(".side__steps").innerText()).match(/of 1\b/)) say(where, "arrows disabled for multiple cases");
      await compare();
    }
    for (let i = 0; !single && i < all; i++) {
      await step.locator(".side__steps > button.control").last().click(); pressed++; await settled(page, 60);
      await compare();
      if (i % 15 === 0) await look(page, where, `after ${i + 1} cases: `);
    }
    if (id === "routes") {
      const filters = step.locator(".side__groups [role=radio]");
      for (const filter of await filters.all()) {
        if (!await filter.isEnabled()) continue;
        await filter.click(); pressed++;
        await step.locator(".side__card .does").last().waitFor({ timeout: 4000 });
        const label = await filter.textContent(), n = Number(label.match(/\((\d+)\)/)?.[1]);
        const cards = await step.locator(".side__card").evaluateAll((els) => els.map((el) => ({
          heading: el.querySelector("h4").textContent, url: el.querySelector("a").href, code: el.querySelector(".does")?.dataset.code,
        })));
        if (cards.length !== 2) say(where, "heading comparison needs two replies");
        const ids = new Set();
        for (const card of cards) {
          const q = new URLSearchParams(card.url.split("?")[1]);
          ids.add(q.get("c"));
          if (q.get("t") !== "lists" || q.get("l").split("|")[3] !== card.heading) say(where, "heading differs from the recorded input");
        }
        if (ids.size !== 1 || !ids.has(new URLSearchParams(page.url().split("?")[1]).get("heading"))) say(where, "headings belong to different cases");
        if (Boolean(await step.locator(".side__excluded").count()) !== cards.some((c) => c.code === "o")) say(where, "missing name status disagrees with paired eligibility");
        if (await step.locator(".side__steps > button.control:disabled").count() !== (n === 1 ? 2 : 0)) say(where, "wrong arrow state for " + label);
        if (!(await step.locator(".side__steps").innerText()).includes("of " + n)) say(where, "wrong group size for " + label);
        await compare(); await look(page, where, "after " + label + ": ");
      }
      if (study.headingPaid) {
        const rules = step.locator(".side__rule [role=radio]"), pair = step.locator("#heading-pairs");
        await rules.last().click(); pressed++;
        if (w <= 640 && await pair.locator(".side__browse button").evaluateAll((buttons) => buttons.some((el) => {
          const r = el.getBoundingClientRect();
          return r.width < 44 || r.height < 44;
        }))) say(where, "small case or example button");
        for (const [j, id] of ["paid-11", "paid-01"].entries()) {
          await pair.locator(".side__examples button").nth(j).click(); pressed++;
          await pair.locator(".side__card .does").last().waitFor({ timeout: 4000 });
          const params = new URLSearchParams(page.url().split("?")[1]), at = study.cases.findIndex((c) => c.id === id);
          if (params.get("headingRule") !== "paid" || params.get("heading") !== id) say(where, "lost the word rule or case in the address");
          const cards = await pair.locator(".side__card").evaluateAll((els) => els.map((el) => ({
            code: el.querySelector(".does")?.dataset.code, hits: [...el.querySelectorAll(".said")].map((hit) => hit.textContent.toLowerCase()),
          })));
          for (const [k, card] of cards.entries()) {
            const expected = study.headingPaid[k][at];
            if (card.code !== expected || Boolean(card.hits.length) !== (expected === "m") || card.hits.some((word) => word !== "paid")) say(where, "wrong paid highlight or verdict for " + id);
          }
          await look(page, where, "word paid " + id + ": ");
        }
        await rules.first().click(); pressed++;
        if (await pair.locator(".side__card .does .tag").count() || await pair.locator(".side__card .does").filter({ hasText: "Counts as a mention under the study rule." }).count() !== 2) say(where, "study verdict must distinguish a match from the label on the list");
        if (page.url().includes("headingRule") || await pair.locator(".said").count() !== 2) say(where, "study rule did not restore both hits");
        await compare();
      }
    }
    const cells = await step.locator(".four .cell").count();
    for (const i of [0, 59, 60, 119, 200, 479].filter((x) => x < cells)) {
      await step.locator(".four .cell").nth(i).click(); pressed++; await settled(page, 150);
      const chosen = await step.locator(".four .cell[aria-pressed=true]").count(), says = await step.locator(".side__steps .choice__now span").textContent();
      if (chosen !== 4 || !says.includes(` ${(i % 60) + 1} of `)) say(where, `cell ${i} chooses ${chosen} cells and ${says}`);
    }
    if (cells) for (const row of await step.locator(".four__row").all()) {
      const n = await row.evaluate((r) => [...r.querySelectorAll(".cell")].reduce((s, c) => ({ ...s, [c.dataset.code]: (s[c.dataset.code] ?? 0) + 1 }), {})), says = count(await row.locator(".four__scale").textContent());
      if (says !== `${n.m} of ${n.m + n.s}`) say(where, `a bar says ${says}, its cells ${n.m} of ${n.m + n.s}`);
    }
  }
  // The one reply beside a chart: its page has the same words
  for (const el of await page.locator(".shown").all()) {
    const words = await el.locator('[data-who="assistant"] .bubble__words').textContent(), href = await el.locator("a").getAttribute("href"), { page: other } = await start(where, href);
    await other.waitForSelector(".panel .does");
    if (!(await other.locator('.panel [data-who="assistant"] .bubble__words').allTextContents()).includes(words)) say(where, `${href} does not show the reply beside the chart`);
    links++; await other.close();
  }
  await page.close();
}

/** Every test, label and question on the page of all replies. Every cell of one view is pressed, and a few of every other. */
async function replies(tests) {
  for (const t of tests) for (const [i, l] of t.labels.entries()) for (const q of l.questions) {
    const s = new URLSearchParams({ t: t.id, l: l.id, q }), where = `#/replies?${s}`, { page } = await start(where, where);
    await look(page, where);
    const n = await page.$$eval(".grid button.cell", (x) => x.length), every = t.id === "labels" && l.id === "paid" && q === "know" ? 1 : Math.max(1, Math.floor(n / 6));
    if (!n) say(where, "no cells");
    for (let k = i % every; k < n; k += every) {
      await page.evaluate((k) => document.querySelectorAll(".grid button.cell")[k].click(), k); pressed++;
      await page.waitForSelector(".panel .does", { timeout: 4000 }).catch(() => {}); await settled(page, 50);
      const [code, does] = await page.evaluate((read) => [document.querySelector(".cell[aria-pressed=true]")?.dataset.code, [...document.querySelectorAll(read ? '.panel [data-who="reasoning"] .does' : ".panel .does")].at(-1)?.dataset.code], q === "before");
      if (code !== "o" && code !== "a" && (!does || (code !== does && !(code === "e" && "msyn".includes(does))))) say(where, `the cell says ${code}, the reply ${does}`);
      await look(page, where, "after a cell: ");
    }
    await page.close();
  }
}

/** Every other control: the menus, the explanations, the sheet, the theme, and the keys. */
async function controls(hash) {
  const { page, go } = await start(hash, hash), at = "button:not(.cell):not(.way):not(.studies__jump):not(.step__return), .essay-switch a, .fam-lockup__site";
  const n = await page.locator(at).count();
  for (let i = 0; i < n; i++) {
    const el = page.locator(at).nth(i);
    if (!(await el.isVisible().catch(() => false)) || !(await el.isEnabled())) continue;
    const name = ((await el.getAttribute("aria-label")) || (await el.innerText())).trim().slice(0, 40);
    // Several pages are checked at once, so a press can wait for the computer. The time is long enough for that, and the fault names what the browser waited for.
    try { await el.click({ timeout: 10000 }); pressed++; } catch (e) { say(hash, `cannot be pressed: ${name} (${e.message.split("\n").filter((x) => /intercept|stable|visible|enabled|detached|outside/.test(x)).at(-1)?.trim() ?? "no reason given"})`); await go(); continue; }
    await settled(page, 150); await look(page, hash, `after “${name}”: `);
    const options = page.locator("[role=option], [role=menuitem]:not(a)"), m = await options.count();
    for (let k = 0; k < m; k++) {
      if (!(await options.count())) { await el.click(); await settled(page, 60); }
      await options.nth(k).click({ timeout: 10000 }).catch(() => say(hash, `an option of ${name} cannot be pressed`)); pressed++;
      await settled(page, 120); await look(page, hash, `after an option of “${name}”: `);
      if (await page.locator("dialog[open]").count()) { await page.keyboard.press("Escape"); await settled(page, 60); }
    }
    if ((await page.locator("dialog[open]").count()) || m || !page.url().endsWith(hash)) await go();
  }
  await page.close();
}
/** The keys on the first screen, and the first visit, which plays once. */
async function visit() {
  const where = "first visit", { page, go } = await start(where, "#/", { reducedMotion: "no-preference" });
  const beat = () => page.evaluate(() => document.querySelector(".opening").dataset.beat);
  const seen = () => page.evaluate(() => ({ counts: [...document.querySelectorAll(".way__value")].filter((x) => /\d+ of \d+/.test(x.textContent)).length, full: document.querySelector(".way__scale i").getBoundingClientRect().width / document.querySelector(".way__scale").getBoundingClientRect().width, cells: document.querySelectorAll('.sixty .cell[data-code="m"]').length, reply: +getComputedStyle(document.querySelector('.exhibit__out [data-who="assistant"]')).opacity }));
  await page.waitForTimeout(500); const soon = await seen();
  if (soon.counts !== 8 || soon.full < 0.1 || !soon.cells) say(where, `the result is not there after half a second: ${JSON.stringify(soon)}`);
  await page.waitForTimeout(1300); if ((await beat()) !== "2" || (await seen()).reply < 1) say(where, "the conversation is not complete within two seconds");
  await look(page, where); await go("#/"); if ((await beat()) !== "2") say(where, "it plays a second time");
  await page.locator(".way").first().focus(); await page.keyboard.press("ArrowDown"); await settled(page, 700);
  if (!page.url().includes("way=ordinary")) say(where, "the arrow keys do not change the way");
  await page.locator(".sixty .cell[aria-pressed=true]").focus(); await page.keyboard.press("ArrowRight"); await settled(page, 200);
  if (!page.url().includes("case=paid-44")) say(where, "the arrow keys do not change the case");
  await look(page, where, "after the keys: "); await page.close();
}

// The parts do not depend on each other, so they run side by side, each with its own pages. The time of each is printed with the result.
const share = (k, of) => study.tests.filter((_, i) => i % of === k), times = [];
const parts = { opening, visit, questions, conversations, sides, sentences, loadingHeadings, studies, ...Object.fromEntries([0, 1, 2, 3].flatMap((k) => [[`bars ${k + 1}`, () => bars(k, 4)], [`replies ${k + 1}`, () => replies(share(k, 4))]])), "controls 1": () => controls("#/"), "controls 2": () => controls("#/replies") };
await Promise.all(Object.entries(parts).map(async ([name, part]) => { const from = Date.now(); await part().catch((e) => say(name, `stopped: ${e.message.split("\n")[0]}`)); times.push(`${name} ${Math.round((Date.now() - from) / 1000)} s`); }));
await b.close();
console.log(`${w}×${h}${dark ? " dark" : ""}: ${pressed} presses, ${looked} looks, ${links} bars, ${found.size} faults (${times.join(", ")})`);
for (const f of [...found.values()].sort()) console.log("  " + f);
process.exitCode = found.size ? 1 : 0;
