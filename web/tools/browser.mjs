// The browser that the tools here drive, and the address of the running site.
import { readdirSync, statSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { chromium } from "playwright-core";

export const SITE = process.env.SITE ?? "http://127.0.0.1:5294/";
export function open() {
  const root = join(homedir(), "Library/Caches/ms-playwright/chromium_headless_shell-1255");
  const folder = readdirSync(root).map((d) => join(root, d)).find((d) => statSync(d).isDirectory() && readdirSync(d).some((f) => f.endsWith("headless-shell")));
  // Drawn without the graphics processor, so that the pictures do not wait when another program is using it.
  return chromium.launch({ args: ["--disable-gpu"], executablePath: join(folder, readdirSync(folder).find((f) => f.endsWith("headless-shell"))) });
}
