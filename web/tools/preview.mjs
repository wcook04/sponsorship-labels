// The picture that a link to the site shows, 1200 × 630: the first screen without the bar, with the title, the abstract and the notes on it.
//   node tools/preview.mjs     (with the site running)
import { fileURLToPath } from "node:url";
import { open, SITE } from "./browser.mjs";
// The page is laid out 1320 pixels wide and drawn at 1200.
const b = await open(), page = await b.newPage({ viewport: { width: 1320, height: 693 }, deviceScaleFactor: 1200 / 1320, colorScheme: "light", reducedMotion: "reduce" });
await page.goto(SITE, { waitUntil: "networkidle" }); await page.waitForSelector(".fig");
await page.addStyleTag({ content: `:root { --bar-over: 0px !important; } .topbar, .top__how, .sec:not([data-section="abstract"]), .pane__close { display: none !important; }
  .text { padding-top: 1.6rem !important; } .top h1 { font-size: 2.2rem !important; } .sec .psg { font-size: 1.34rem !important; }` });
await page.waitForTimeout(500);
if (!(await page.$(".ask[data-open]"))) await page.click(".ask__q");
await page.waitForTimeout(700);
// The open question stands at the top of the pane, under a whole line.
await page.evaluate(() => { const body = document.querySelector(".pane__body"), el = document.querySelector(".ask[data-open]"); body.scrollTop += el.getBoundingClientRect().top - body.getBoundingClientRect().top + 1; });
await page.waitForTimeout(200);
await page.screenshot({ path: fileURLToPath(new URL("../public/link-preview.png", import.meta.url)) });
await b.close();
