// The picture that a link to the site shows, 1200 × 630: the first screen without the bar, with the title, the abstract and Figure 1.
//   node tools/preview.mjs     (with the site running)
import { fileURLToPath } from "node:url";
import { open, SITE } from "./browser.mjs";
// The page is laid out 1320 pixels wide and drawn at 1200.
const b = await open(), page = await b.newPage({ viewport: { width: 1320, height: 693 }, deviceScaleFactor: 1200 / 1320, colorScheme: "light", reducedMotion: "reduce" });
await page.goto(SITE, { waitUntil: "networkidle" }); await page.waitForSelector(".fig");
await page.addStyleTag({ content: `.topbar, .rd-how, .sec:not([data-section="abstract"]), .nt, .rd-ties { display: none !important; }
  .rd-top h1 { font-size: 2.35rem !important; } .sec .psg { font-size: 1.45rem !important; }` });
await page.waitForTimeout(500);
await page.screenshot({ path: fileURLToPath(new URL("../public/link-preview.png", import.meta.url)) });
await b.close();
