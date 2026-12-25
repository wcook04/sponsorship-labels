// Pictures of the running site, for looking at.  node tools/shot.mjs <out folder> '<json>'
// where <json> is a list of { name, hash, w, h, dark, full, do: [step, ...] } and a step is one of
//   {click:"css"} {hover:"css"} {key:"ArrowRight"} {drag:["css",dx,dy]} {wait:ms} {shot:"name"} {eval:"js expression, printed"}
// `css` may be any Playwright selector, for example "text=Doubled". Console errors are printed.
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { open, SITE } from "./browser.mjs";
const [out, list] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await open();
for (const { name, hash = "#/", w = 1440, h = 860, dark = false, full = false, do: steps = [] } of JSON.parse(list)) {
  const page = await browser.newPage({ viewport: { width: w, height: h }, colorScheme: dark ? "dark" : "light", hasTouch: w < 500, isMobile: w < 500 });
  page.on("console", (m) => m.type() === "error" && console.log(name, "console:", m.text().slice(0, 300)));
  page.on("pageerror", (e) => console.log(name, "error:", e.message.slice(0, 300)));
  await page.goto(`${SITE}${hash}`, { waitUntil: "networkidle" });
  await page.waitForTimeout(700);
  const save = async (as) => { await page.screenshot({ path: join(out, `${as}.png`), fullPage: full }); console.log(join(out, `${as}.png`)); };
  for (const s of steps) {
    try {
      if (s.click) await page.click(s.click, { timeout: 3000 });
      if (s.hover) await page.hover(s.hover, { timeout: 3000 });
      if (s.key) await page.keyboard.press(s.key);
      if (s.drag) { const b = await page.locator(s.drag[0]).first().boundingBox(); await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2); await page.mouse.down(); await page.mouse.move(b.x + b.width / 2 + s.drag[1], b.y + b.height / 2 + (s.drag[2] ?? 0), { steps: 8 }); await page.mouse.up(); }
      if (s.eval) console.log(name, JSON.stringify(await page.evaluate(s.eval)));
      if (s.shot) await save(s.shot);
    } catch (e) { console.log(name, JSON.stringify(s), "failed:", e.message.split("\n")[0]); }
    await page.waitForTimeout(s.wait ?? 350);
  }
  await save(name);
  await page.close();
}
await browser.close();
