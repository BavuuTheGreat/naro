// Usage: node scripts/screenshot.mjs [baseUrl]. Saves PNGs to ./screenshots and prints console errors.
import { chromium } from "playwright";

const base = process.argv[2] ?? "http://localhost:5190";
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const errors = [];
const shots = [
  { name: "landing-1440", path: "/", w: 1440, h: 900, full: true },
  { name: "landing-390", path: "/", w: 390, h: 844, full: true },
  { name: "app-1440", path: "/app", w: 1440, h: 900, full: true, wait: 3000 },
  { name: "app-viewport-1440", path: "/app", w: 1440, h: 900, full: false, wait: 3000 },
];
for (const s of shots) {
  const ctx = await browser.newContext({ viewport: { width: s.w, height: s.h }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on("console", (m) => { if (["error", "warning"].includes(m.type())) errors.push(`[${s.name}] ${m.type()}: ${m.text()}`); });
  page.on("pageerror", (e) => errors.push(`[${s.name}] pageerror: ${e.message}`));
  await page.goto(base + s.path, { waitUntil: "load" });
  // trigger scroll-reveals before a full-page capture
  if (s.full) {
    const h = await page.evaluate(() => document.body.scrollHeight);
    for (let y = 0; y < h; y += 500) { await page.evaluate((yy) => window.scrollTo(0, yy), y); await page.waitForTimeout(120); }
    await page.evaluate(() => window.scrollTo(0, 0));
  }
  await page.waitForTimeout(s.wait ?? 800);
  await page.screenshot({ path: `screenshots/${s.name}.png`, fullPage: s.full });
  await ctx.close();
}
await browser.close();
console.log(errors.length ? errors.join("\n") : "no console errors/warnings");
