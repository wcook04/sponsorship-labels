// Frames of the first visit.   node tools/film.mjs <out folder> [dark]
import { mkdirSync } from "node:fs";
import { join } from "node:path";
import { open, SITE } from "./browser.mjs";
const [out, theme] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const b = await open(), page = await b.newPage({ viewport: { width: 1440, height: 790 }, colorScheme: theme === "dark" ? "dark" : "light" });
await page.goto(SITE); await page.waitForSelector(".opening");
const t = Date.now();
for (const at of [100, 400, 700, 1200, 1800, 2500]) { await page.waitForTimeout(Math.max(0, at - (Date.now() - t))); await page.screenshot({ path: join(out, `t${String(at).padStart(4, "0")}.png`) }); console.log(at, Date.now() - t, await page.evaluate(() => document.querySelector(".opening").dataset.beat)); }
await b.close();
