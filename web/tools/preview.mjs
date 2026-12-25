// The picture that a link to the site shows, 1200 × 630: the first screen itself, with the case that a visitor sees first.
//   node tools/preview.mjs     (with the site running)
import { fileURLToPath } from "node:url";
import { open, SITE } from "./browser.mjs";
// The page is laid out 1440 pixels wide and drawn at 1200.
const b = await open(), page = await b.newPage({ viewport: { width: 1440, height: 756 }, deviceScaleFactor: 1200 / 1440, colorScheme: "light", reducedMotion: "reduce" });
await page.goto(`${SITE}#/?way=sponsored`); await page.waitForSelector(".exhibit__out .bubble__words"); await page.waitForTimeout(900);
await page.addStyleTag({ content: `.topbar, .exhibit__head > :not(h2), .front > :not(.front__top, .opening) { display: none !important; } #app, main, .front { padding-top: 0 !important; }
  .front__top { padding-top: 0.7rem !important; } .front__top h1 { font-size: 2.35rem !important; } :focus-visible { outline: none !important; }` });
await page.evaluate(() => scrollTo(0, 0)); await page.waitForTimeout(300);
await page.screenshot({ path: fileURLToPath(new URL("../public/link-preview.png", import.meta.url)) });
await b.close();
