// Reads the whole page and presses everything on it, at six window sizes side by side, and prints what is wrong: errors and failed
// requests, sideways scrolling, text over text, text that is cut off or under 13 px, too little contrast, notes far from their words, a count
// that moves when the replies open, replies that are not those of the count or begin below the window, links that lead nowhere and ways back that do not
// return, links that do nothing while the replies are open, text that moves when the figures arrive, and a place that is lost when the device is
// turned or the page is loaded again.
//   node tools/check.mjs [name of a size]     (with the site running)
import { readFileSync } from "node:fs";
import { open, SITE } from "./browser.mjs";

const SIZES = [["laptop", 1440, 790], ["desktop", 2000, 1100], ["monitor", 2560, 1313], ["small", 1100, 760], ["tablet", 820, 1180], ["phone", 390, 844]];
const NEAR = 16;
const notes = JSON.parse(readFileSync(new URL("../content/notes.json", import.meta.url), "utf8"));
const began = Date.now();

/** Runs in the page. What is wrong with everything drawn in `scope`, and how many pieces of text were read. */
function look(scope) {
  const out = [], short = (s) => s.trim().replace(/\s+/g, " ").slice(0, 50), over = document.documentElement.scrollWidth - innerWidth;
  if (over > 1) out.push(`scrolls sideways by ${over} px`);
  const canvas = (window.__c ??= Object.assign(document.createElement("canvas"), { width: 1, height: 1 }).getContext("2d", { willReadFrequently: true })), known = (window.__k ??= new Map());
  const rgba = (c) => { if (!known.has(c)) { canvas.clearRect(0, 0, 1, 1); canvas.fillStyle = c; canvas.fillRect(0, 0, 1, 1); const d = canvas.getImageData(0, 0, 1, 1).data; known.set(c, [d[0], d[1], d[2], d[3] / 255]); } return known.get(c); };
  const on = (a, b) => [0, 1, 2].map((i) => a[i] * a[3] + b[i] * (1 - a[3])).concat(1);
  const lum = (c) => [0, 1, 2].map((i) => c[i] / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)).reduce((s, v, i) => s + v * [0.2126, 0.7152, 0.0722][i], 0);
  const texts = [], root = document.querySelector(scope), it = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let read = 0;
  while (it.nextNode()) {
    const t = it.currentNode, el = t.parentElement;
    if (!t.data.trim() || el.closest("noscript, script, style, .visually-hidden, .skip-link") || !el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
    read++;
    const s = getComputedStyle(el), svg = el.closest("svg"), px = parseFloat(s.fontSize) * (svg?.getScreenCTM?.()?.a ?? 1);
    if (px < 12.95 && !el.closest("sup, sub")) out.push(`${px.toFixed(1)} px: ${short(t.data)}`);
    const r = document.createRange(); r.selectNodeContents(t);
    let clip = { left: -1e6, top: -1e6, right: 1e6, bottom: 1e6 }, layer = null; const grounds = [];
    for (let p = el; p; p = p.parentElement) {
      const q = getComputedStyle(p), bg = rgba(q.backgroundColor);
      if (bg[3] > 0 && !grounds.some((g) => g[3] === 1)) grounds.push(bg);
      if (!layer && p.matches(".topbar, .where__list, .ev-bar, .ev-strip, .op")) layer = p;
      if (p === document.documentElement || p === document.body || !/auto|scroll|hidden|clip/.test(q.overflowX + q.overflowY)) continue;
      const b = p.getBoundingClientRect(), scrolls = /auto|scroll/.test(q.overflowY);
      if (!scrolls || p.scrollWidth <= p.clientWidth + 1) for (const c of r.getClientRects()) if (c.width > 1 && (c.right > b.right + 1.5 || c.left < b.left - 1.5 || (!scrolls && (c.bottom > b.bottom + 2 || c.top < b.top - 2)))) { out.push(`cut off: ${short(t.data)}`); break; }
      if (/auto|scroll/.test(q.overflowX) && p.scrollWidth > p.clientWidth + 1) out.push(`scrolls sideways inside: ${short(p.textContent)}`);
      clip = { left: Math.max(clip.left, b.left), top: Math.max(clip.top, b.top), right: Math.min(clip.right, b.right), bottom: Math.min(clip.bottom, b.bottom) };
    }
    const ground = grounds.reverse().reduce((under, g) => on(g, under), [255, 255, 255, 1]), ink = on(rgba(svg && s.fill !== "none" ? s.fill : s.color), ground), [hi, lo] = [lum(ink), lum(ground)].sort((a, b) => b - a), ratio = (hi + 0.05) / (lo + 0.05);
    if (ratio < (px >= 24 || (px >= 18.6 && +s.fontWeight >= 700) ? 3 : 4.5) - 0.02) out.push(`contrast ${ratio.toFixed(2)}: ${short(t.data)}`);
    for (const c of r.getClientRects()) {
      if (c.width < 1.5) continue;
      if (c.right > innerWidth + 1 || c.left < -1) out.push(`outside the window: ${short(t.data)}`);
      const x = { left: Math.max(c.left, clip.left), top: Math.max(c.top, clip.top) + c.height * 0.22, right: Math.min(c.right, clip.right), bottom: Math.min(c.bottom, clip.bottom) - c.height * 0.22 };
      if (x.right - x.left > 1 && x.bottom - x.top > 1) texts.push({ ...x, layer, t, say: short(t.data) });
    }
  }
  texts.sort((a, b) => a.top - b.top);
  for (let i = 0; i < texts.length; i++) for (let j = i + 1; j < texts.length && texts[j].top < texts[i].bottom; j++) {
    const a = texts[i], c = texts[j];
    if (a.t !== c.t && a.layer === c.layer && Math.min(a.right, c.right) - Math.max(a.left, c.left) > 1.5 && Math.min(a.bottom, c.bottom) - Math.max(a.top, c.top) > 1.5) out.push(`text over text: “${a.say}” and “${c.say}”`);
  }
  return { out: [...new Set(out)], read };
}

async function size(browser, [name, w, h], dark) {
  const found = new Set(), did = { texts: 0, counts: 0, links: 0, notes: 0, controls: 0, drift: 0 }, one = w < 992, touch = one, say = (x) => found.add(x);
  const page = await browser.newPage({ viewport: { width: w, height: h }, colorScheme: dark ? "dark" : "light", hasTouch: touch, isMobile: touch, reducedMotion: "reduce" });
  page.setDefaultTimeout(6000);
  page.on("pageerror", (e) => say(`error: ${e.message}`));
  page.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") say(`console: ${m.text().slice(0, 160)}`); });
  page.on("response", (r) => { if (r.status() >= 400) say(`${r.status()} ${r.url()}`); });
  const wait = (ms = 40) => page.waitForTimeout(ms), y = () => page.evaluate(() => Math.round(scrollY));
  const check = async (scope, where) => { const { out, read } = await page.evaluate(look, scope); did.texts += read; for (const x of out) say(`${where}${x}`); };
  const start = async (hash = "") => { await page.goto("about:blank"); await page.goto(SITE + hash, { waitUntil: "networkidle" }); await page.waitForSelector(".psg"); await page.evaluate(() => document.fonts.ready); await wait(250); };
  await start();
  await check("body", "");
  for (const n of await page.evaluate((ids) => ids.filter((id) => !document.querySelector(`.rd-words[data-note="${id}"]`)), notes.map((n) => n.id))) say(`the words of note ${n} are not in the text`);
  if (!one) for (const [id, off] of await page.evaluate(() => { const rem = parseFloat(getComputedStyle(document.documentElement).fontSize); return [...document.querySelectorAll(".nt")].map((n) => [n.dataset.note, (n.getBoundingClientRect().top - (document.querySelector(`.rd-words[data-note="${n.dataset.note}"]`)?.getBoundingClientRect().top ?? 0)) / rem]); })) {
    did.notes++; did.drift = Math.max(did.drift, Math.abs(off));
    if (Math.abs(off) > NEAR) say(`note ${id} is ${off.toFixed(1)} rem from its words`);
  }
  if (!one && await page.evaluate(() => document.querySelector(".fig").getBoundingClientRect().bottom) > h) say("Figure 1 is not whole on the first screen");
  const figure4 = await page.locator('.fig[data-n="4"]').innerText();
  if (!one && !["First set", "New set", "Both sets"].every((x) => figure4.includes(x))) say("Figure 4 does not show its three columns of counts");
  if (dark) { await page.close(); return { name: `${name}, dark`, found, did }; }

  // In one column the marked words open their notes, all of them at once here, so that their counts are pressed too.
  if (one) {
    for (const x of await page.locator(".rd-words[role]").all()) { await x.evaluate((el) => el.click()); did.notes++; }
    await wait(); await check(".rd", "with the notes open: ");
    if (await page.locator(".nt").count() !== notes.length) say("not every note opened");
  }
  // Every count opens its replies. The page stays where it is, the count stays lit, and Escape and the count itself both close them.
  const counts = page.locator(".rd .count"), total = await counts.count(), seen = new Set();
  for (let i = 0; i < total; i++) {
    const count = counts.nth(i), [set, words] = await count.evaluate((el) => { el.scrollIntoView({ block: "center" }); return [el.dataset.set, el.textContent]; }), where = `${words} (${set}): `;
    const before = await y(), stood = await count.evaluate((el) => el.getBoundingClientRect().top);
    await count.evaluate((el) => { el.focus({ preventScroll: true }); el.click(); }); did.counts++;
    await page.waitForSelector(".op", { timeout: 3000 }).catch(() => say(`${where}opens nothing`));
    const fresh = !seen.has(set); seen.add(set);
    await wait(fresh ? 130 : 30);
    const s = await count.evaluate((el) => { const c = el.getBoundingClientRect(), p = document.querySelector(".op").getBoundingClientRect(); return { lit: el.hasAttribute("data-open"), top: c.top, bottom: c.bottom, right: c.right, panel: p.top, left: p.left, says: document.querySelector(".op").innerText, inside: document.querySelector(".op").contains(document.activeElement) }; });
    if (!s.lit) say(`${where}the count is not lit`);
    if (!s.inside) say(`${where}the focus does not go to the replies`);
    if (one ? s.bottom > s.panel || s.top < 50 : Math.abs(s.top - stood) > 2) say(`${where}${one ? "the count is not in sight above the sheet" : "the count moved"}`);
    const n = /\d+/.exec(words)?.[0];
    if (n && !new RegExp(`\\b${n}\\b`).test(s.says)) say(`${where}the replies do not show this number`);
    if (fresh) {
      const reply = page.locator('.op .ev-said[data-who="model"]').first();
      await reply.waitFor({ timeout: 3000 }).catch(() => say(`${where}shows no reply`));
      if (name === "laptop") { const line = await reply.evaluate((el) => { const r = document.createRange(); r.selectNodeContents(el.lastElementChild ?? el); return r.getClientRects()[0].bottom; }); if (line > h) say(`${where}the first line of the reply is ${Math.round(line - h)} px below the window`); }
      await check(".op", `replies to ${set}: `);
      const buttons = page.locator('.op__in button:enabled:not(:text-is("Close"))'), many = Math.min(await buttons.count(), 6);
      for (let b = 0; b < many; b++) { await buttons.nth(b).evaluate((el) => el.click()).catch(() => undefined); did.controls++; await wait(30); }
      if (!(await page.locator(".op").count())) say(`${where}a control inside closes the replies`);
      await check(".op", `replies to ${set}, after its controls: `);
    }
    if (!one && i % 3 === 0) await count.evaluate((el) => el.click()); else if (i % 3 === 1) await page.locator('.op button:text-is("Close")').click(); else await page.keyboard.press("Escape");
    await page.waitForSelector(".op", { state: "detached", timeout: 2000 }).catch(() => say(`${where}the replies do not close`));
    await wait(20);
    if (Math.abs(await y() - before) > 1) say(`${where}closing moved the page by ${await y() - before} px`);
    if (!(await count.evaluate((el) => document.activeElement === el))) say(`${where}the focus does not come back`);
  }
  // The replies opened by keyboard take Page Down, and the paper stays.
  if (!touch) {
    const count = page.locator('.rd .psg .count[data-set="paid"]').first();
    await count.evaluate((el) => { el.scrollIntoView({ block: "center" }); el.focus({ preventScroll: true }); });
    const before = await y(), scrolled = () => page.evaluate(() => Math.max(...[...document.querySelectorAll(".op, .op *")].map((el) => el.scrollTop))), room = () => page.evaluate(() => Math.max(...[...document.querySelectorAll(".op, .op *")].filter((el) => /auto|scroll/.test(getComputedStyle(el).overflowY)).map((el) => el.scrollHeight - el.clientHeight)));
    await page.keyboard.press("Enter"); await page.locator('.op .ev-said[data-who="model"]').first().waitFor(); await wait(150);
    await page.keyboard.press("PageDown"); await wait(250);
    if (await y() !== before) say("Page Down moves the paper while the replies are open");
    if (await room() > 20 && await scrolled() === 0) say("Page Down does not move the replies");
    await page.keyboard.press("Escape"); await wait(80);
  }
  // Every link inside the page arrives, and the way back returns.
  const inside = page.locator(".rd .ref");
  for (let i = 0; i < await inside.count(); i++) {
    const a = inside.nth(i), words = await a.evaluate((el) => { el.scrollIntoView({ block: "center" }); return el.textContent; }), before = await y(); did.links++;
    await a.evaluate((el) => el.click()); await wait(50);
    const there = await page.evaluate(() => { const b = document.querySelector("[data-here]")?.getBoundingClientRect(); return location.hash === "#/abstract" ? scrollY === 0 : b && b.top >= 50 && b.top < innerHeight - 40; });
    if (!there) say(`the link “${words}” does not arrive`);
    if (i % 5 === 0) await check(".topbar", "bar with the way back: ");
    if (i % 2) await page.keyboard.press("Escape"); else await page.locator(".topbar__back").click();
    await wait(60);
    if (Math.abs(await y() - before) > 1) say(`the way back from “${words}” misses by ${await y() - before} px`);
    if (await page.locator(".topbar__back").count()) say(`the way back from “${words}” stays`);
  }
  // Every section by the list in the bar.
  const sections = await page.locator("[data-section]").count();
  for (let i = 0; i < sections; i++) {
    if (await page.locator(".topbar__back").count()) { await page.locator(".topbar__back").click(); await wait(80); } else { await page.evaluate(() => scrollTo(0, 2000)); await wait(60); }
    if (!(await page.locator(".where__now").count())) { say(`no name of the section in the bar at ${await y()} px, ${await page.evaluate(() => document.querySelector("#top").getBoundingClientRect().bottom)}`); continue; }
    await page.locator(".where__now").click(); did.controls++;
    if (i === 0) { await wait(200); await check(".topbar", "list of sections: "); }
    const item = page.locator(".where__list a").nth(i), id = (await item.getAttribute("href")).slice(2).replace(/^s/, "");
    await item.evaluate((el) => el.click()); await wait(80);
    if (touch) await check(".topbar", `bar at ${id}: `);
    const top = await page.evaluate((id) => document.getElementById(`h-${id}`).getBoundingClientRect().top, id);
    if (id === "abstract" ? await y() !== 0 : top < 50 || top > h - 40) say(`the list of sections does not reach ${id}`);
  }
  // Addresses with a passage and with replies.
  await start("#/6.3"); if (!(await page.evaluate(() => { const b = document.querySelector("#p-6\\.3").getBoundingClientRect(); return b.top >= 50 && b.top < innerHeight / 2; }))) say("an address with a passage does not reach it");
  for (const id of ["1.4", "3.3", "5.1", "s5.1", "7.4", "7.4?r=runs", "7.2?r=data", "ref.6"]) {
    await start(`#/${id}`); await wait(350);
    const [passage, set] = id.split("?r="), top = await page.evaluate(([p, set]) => ((set && document.querySelector(".count[data-open]")) || document.getElementById(p.startsWith("s") ? `h-${p.slice(1)}` : `p-${p}`)).getBoundingClientRect().top, [passage, set]), least = await page.evaluate(() => document.documentElement.scrollHeight - innerHeight - scrollY < 2);
    if (!(top >= 50 && top < (set && one ? await page.evaluate(() => document.querySelector(".op").getBoundingClientRect().top) : least ? h - 60 : h / 2))) say(`the address #/${id} opens with its place at ${Math.round(top)} px`);
  }
  // A page that is loaded again opens where it was left.
  for (const to of [2400, 5200]) {
    await start(); await page.evaluate((to) => scrollTo(0, to), to); await wait(500); const was = await y();
    await page.reload({ waitUntil: "networkidle" }); await page.waitForSelector(".psg"); await wait(400);
    if (Math.abs(await y() - was) > 2) say(`loading the page again at ${was} px opens it at ${await y()} px`);
  }
  // In one column a press on the bar closes the replies first.
  // A link in the paper or in the bar works while the replies are open, and Back opens the replies again at their count.
  for (const [address, link] of [["#/7.2", '#p-7\\.2 .ref[href="#/4.3"]'], ["#/3.1", '#p-3\\.1 .ref'], ...(one ? [] : [["#/2.1", '.where__list a[href$="s7"], .where__list a[href$="/7"]']])]) {
    await start(address);
    const count = page.locator(".rd .psg .count").nth(address === "#/2.1" ? 8 : 0), mine = address === "#/7.2" ? page.locator('#p-7\\.2 .count').first() : address === "#/3.1" ? page.locator("#p-3\\.1 .count").first() : count;
    await mine.evaluate((el) => { el.scrollIntoView({ block: "center" }); el.click(); }); await page.waitForSelector(".op"); await wait(200);
    const from = await y(); if (address === "#/2.1") { await page.locator(".where__now").click(); await wait(60); }
    await page.locator(link).first().evaluate((el) => el.click()); await wait(350);
    const there = await page.evaluate(() => { const b = document.querySelector("[data-here]")?.getBoundingClientRect(); return !!b && b.bottom > 50 && b.top < innerHeight - 40; });
    if (!there || await page.locator(".op").count()) say(`with the replies open at ${address}, a link to ${await page.evaluate(() => location.hash)} does not arrive`);
    await page.goBack(); await wait(350);
    if (!(await page.locator(".op").count()) || Math.abs(await y() - from) > 60) say(`Back from that link misses the replies at ${address} by ${await y() - from} px`);
  }
  // The text stays where it is when the figures arrive after it.
  if (one) {
    let late = []; const slow = /data\/(study|cases)/; await page.route(slow, (r) => { if (late) late.push(r); else void r.continue(); });
    await page.goto("about:blank"); await page.goto(SITE, { waitUntil: "domcontentloaded" }); await page.waitForSelector(".psg"); await wait(400);
    const at = () => page.evaluate(() => document.getElementById("p-5.2").getBoundingClientRect().top);
    await page.evaluate(() => document.getElementById("p-5.2").scrollIntoView({ block: "center" })); await wait(100);
    const was = await at(), held = late; late = undefined; for (const r of held) await r.continue(); await wait(900);
    if (Math.abs(await at() - was) > 60) say(`the text moves by ${Math.round(await at() - was)} px when the figures arrive`);
    await page.unroute(slow);
  }
  await start("#/6.1?r=sonnet"); const c = await page.evaluate(() => { const b = document.querySelector(".count[data-open]")?.getBoundingClientRect(); return b && b.top > 50 && b.bottom < (innerWidth < 992 ? document.querySelector(".op").getBoundingClientRect().top : innerHeight); });
  if (!c) say("an address with replies does not show its count");
  // A device that is turned, and turned back, shows the same line at the top.
  if (touch) for (const id of ["2.4", "5.4", "6.4"]) {
    await start(`#/${id}`); const at = () => page.evaluate((id) => Math.round(document.getElementById(`p-${id}`).getBoundingClientRect().top), id), was = await at();
    await page.setViewportSize({ width: h, height: w }); await wait(600);
    if (await at() < 0 || await at() > w / 2) say(`turning the device loses passage ${id}`);
    await page.setViewportSize({ width: w, height: h }); await wait(600);
    if (Math.abs(await at() - was) > 40) say(`turning the device back moves passage ${id} by ${await at() - was} px`);
  }
  // The sheet closes when it is pulled down.
  if (touch) {
    const cdp = await page.context().newCDPSession(page);
    for (const [name, part] of [["the handle", ".op__grip"], ["the steps", ".ev-steps"], ["the next arrow", ".ev-steps button:last-of-type"]]) {
      await start("#/6.1?r=sonnet");
      const b = await page.locator(part).boundingBox(), x = b.x + b.width / 2, from = b.y + b.height / 2, touchAt = (type, y) => cdp.send("Input.dispatchTouchEvent", { type, touchPoints: y ? [{ x, y }] : [] });
      await touchAt("touchStart", from); for (let k = 1; k < 9; k++) { await touchAt("touchMove", from + k * 25); await wait(16); } await touchAt("touchEnd"); await wait(200);
      if (await page.locator(".op").count()) say(`pulling the sheet down by ${name} does not close it`);
    }
    // A label of a figure that opens replies stays in sight above them.
    await start(); const label = page.locator('.fig[data-n="2"] button', { hasText: "The cottage in Figure 1" });
    if (await label.count()) { await label.scrollIntoViewIfNeeded(); await label.tap(); await wait(300); const [t, p] = await page.evaluate(() => [document.querySelector('.fig[data-n="2"] .fg-squares').getBoundingClientRect(), document.querySelector(".op").getBoundingClientRect()].map((b) => b.top)); if (t < 50 || t > p - 16) say(`the squares under the pressed label in Figure 2 are at ${Math.round(t)} px, and the sheet at ${Math.round(p)}`); }
  }
  await start(); await page.locator(".topbar__scheme").click(); did.controls++; await wait(300);
  if (await page.evaluate(() => document.documentElement.dataset.theme) !== "dark") say("the switch to dark mode does nothing");
  await check("body", "dark: ");
  await page.close();
  return { name, found, did };
}

/** The files and works that the page links to. The site's own files are asked for, and the others need a whole address. */
async function links(browser) {
  const found = new Set(), page = await browser.newPage(); await page.goto(SITE, { waitUntil: "networkidle" }); await page.waitForSelector(".psg");
  const all = await page.$$eval(".topbar a, .rd .cite", (x) => [...new Set(x.map((a) => a.href))]);
  await Promise.all(all.map(async (to) => {
    if (!to.startsWith(new URL(SITE).origin)) { if (!/^https:\/\/[\w.-]+\.\w+\//.test(to)) found.add(`not an address: ${to}`); return; }
    const r = await page.request.get(to); if (!r.ok() || (/\.pdf/.test(to) && !/pdf/.test(r.headers()["content-type"]))) found.add(`${r.status()} ${to}`);
  }));
  await page.close(); return { name: "files and works", found, did: { links: all.length } };
}

const only = process.argv[2], sizes = SIZES.filter(([n]) => !only || n === only), browsers = await Promise.all(sizes.map(() => open()));
const results = await Promise.all([...sizes.map((s, i) => size(browsers[i], s)), ...sizes.map((s, i) => size(browsers[i], s, true)), links(browsers[0])].map((p) => p.catch((e) => ({ name: "the check itself", found: new Set([e.message.split("\n").slice(0, 3).join(" ")]), did: {} }))));
await Promise.all(browsers.map((b) => b.close()));
let wrong = 0;
for (const { name, found, did } of results) {
  wrong += found.size;
  console.log(`${name}: ${Object.entries(did).filter(([k, v]) => v && k !== "drift").map(([k, v]) => `${v} ${k}`).join(", ")}${did.drift ? `, furthest note ${did.drift.toFixed(1)} rem` : ""}. ${found.size ? `${found.size} wrong:` : "Nothing wrong."}`);
  for (const x of [...found].slice(0, 40)) console.log(`  ${x}`);
}
console.log(`${Math.round((Date.now() - began) / 1000)} s`);
process.exitCode = wrong ? 1 : 0;
