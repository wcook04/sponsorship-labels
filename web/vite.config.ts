import { existsSync, readFileSync } from "node:fs";
import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";
import { ADDRESS, AUTHOR, DESCRIPTION, PLAIN, result, SITE_NAME, TITLE } from "./src/copy.ts";

// A static page. `public/data` holds the replies and is copied into `dist` unchanged. The words of index.html come from src/copy.ts,
// and the result that it states without JavaScript is counted from the data.
const words = (): Plugin => ({
  name: "words",
  transformIndexHtml: (html) => {
    const file = new URL("./public/data/study.json", import.meta.url);
    const text: Record<string, string> = { TITLE, SITE_NAME, DESCRIPTION, AUTHOR, IMAGE: PLAIN.image, GUIDE: PLAIN.guide, WITHOUT: PLAIN.without, PAPER: PLAIN.paper, SUPPLEMENT: PLAIN.supplement, DATA: PLAIN.data, FILES: PLAIN.files, SITE: ADDRESS.site, REPO: ADDRESS.repo, RESULT: existsSync(file) ? result(JSON.parse(readFileSync(file, "utf8"))) : "" };
    return html.replace(/\{\{(\w+)\}\}/g, (_, k: string) => text[k].replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;"));
  },
});
export default defineConfig({
  base: "./",
  plugins: [react(), words()],
  build: { outDir: "dist", emptyOutDir: true, target: "es2022" },
  server: { host: "127.0.0.1", port: Number(process.env.PORT ?? 5294), strictPort: true },
});
