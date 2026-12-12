// Usage: CHROME_PATH=... node scripts/screenshot-v6.mjs [baseUrl]. v6 shots (two products, minimal home) -> ./screenshots/v6-*.png
import { chromium } from "playwright";
const base = process.argv[2] ?? "http://localhost:5190";
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
async function open(path, w = 1440, h = 900) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  const page = await ctx.newPage();
  await page.goto(base + path, { waitUntil: "load" });
  return { ctx, page };
}
async function scrollAll(page) {
  const h = await page.evaluate(() => document.body.scrollHeight);
  for (let y = 0; y < h; y += 400) { await page.evaluate((yy) => window.scrollTo(0, yy), y); await page.waitForTimeout(200); }
  await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(1500);
}
{ const { ctx, page } = await open("/"); await scrollAll(page); await page.screenshot({ path: "screenshots/v6-home.png", fullPage: true }); await ctx.close(); }
for (const [name, i] of [["grid", -1], ["grid-hover-sakhius", 1]]) {
  const { ctx, page } = await open("/");
  await page.evaluate(() => document.querySelector("#products").scrollIntoView()); await page.waitForTimeout(1500);
  if (i >= 0) { const card = page.locator("#products a").nth(i); await card.hover(); await page.waitForTimeout(900); }
  await page.screenshot({ path: `screenshots/v6-${name}.png` }); await ctx.close();
}
{ const { ctx, page } = await open("/"); await page.waitForTimeout(800); await page.getByRole("button", { name: /products/i }).first().hover(); await page.waitForTimeout(700); await page.screenshot({ path: "screenshots/v6-nav-products.png" }); await ctx.close(); }
{ const { ctx, page } = await open("/products/sakhius"); await page.waitForTimeout(1500); await page.screenshot({ path: "screenshots/v6-sakhius-hero.png" }); await scrollAll(page); await page.screenshot({ path: "screenshots/v6-sakhius-full.png", fullPage: true }); await ctx.close(); }
{ const { ctx, page } = await open("/", 390, 844); await scrollAll(page); await page.screenshot({ path: "screenshots/v6-home-390.png", fullPage: true }); await ctx.close(); }
await browser.close();
