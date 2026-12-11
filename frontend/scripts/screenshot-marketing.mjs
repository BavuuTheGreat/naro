// Usage: node scripts/screenshot-marketing.mjs [baseUrl]. Marketing routes -> ./screenshots, prints console errors.
import { chromium } from "playwright";

const base = process.argv[2] ?? "http://localhost:5190";
const out = process.env.OUT ?? "screenshots";
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const errors = [];
const shots = [
  { name: "home-1440", path: "/", w: 1440, h: 900, full: true },
  { name: "home-viewport-1440", path: "/", w: 1440, h: 900, full: false, wait: 4500 },
  { name: "home-390", path: "/", w: 390, h: 844, full: true },
  { name: "mining-1440", path: "/products/mining", w: 1440, h: 900, full: true },
  { name: "surveillance-1440", path: "/products/surveillance", w: 1440, h: 900, full: true },
  { name: "traffic-1440", path: "/products/traffic", w: 1440, h: 900, full: true },
  { name: "menu-1440", path: "/", w: 1440, h: 900, full: false, hover: "button[aria-controls=products-menu]" },
];
for (const s of shots) {
  const ctx = await browser.newContext({ viewport: { width: s.w, height: s.h }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  page.on("console", (m) => { if (["error", "warning"].includes(m.type())) errors.push(`[${s.name}] ${m.type()}: ${m.text()}`); });
  page.on("pageerror", (e) => errors.push(`[${s.name}] pageerror: ${e.message}`));
  await page.goto(base + s.path, { waitUntil: "load" });
  if (s.full) {
    const h = await page.evaluate(() => document.body.scrollHeight);
    for (let y = 0; y < h; y += 400) { await page.evaluate((yy) => window.scrollTo(0, yy), y); await page.waitForTimeout(150); }
    await page.evaluate(() => window.scrollTo(0, 0));
  }
  if (s.hover) await page.hover(s.hover);
  await page.waitForTimeout(s.wait ?? 1200);
  await page.screenshot({ path: `${out}/${s.name}.png`, fullPage: s.full });
  await ctx.close();
}
await browser.close();
console.log(errors.length ? errors.join("\n") : "no console errors/warnings");
