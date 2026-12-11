// Usage: CHROME_PATH=... node scripts/screenshot-v5.mjs [baseUrl]. v5 shots: Ovoo page, product-card hovers, Ortoo -> ./screenshots/v5-*.png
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
for (const [name, path] of [["ovoo", "/products/ovoo"], ["ortoo", "/products/ortoo"]]) {
  const { ctx, page } = await open(path); await scrollAll(page);
  await page.screenshot({ path: `screenshots/v5-${name}.png`, fullPage: true }); await ctx.close();
}
for (const [name, i] of [["grid-hover-ovoo", 0], ["grid-hover-ortoo", 4]]) {
  const { ctx, page } = await open("/");
  await page.evaluate(() => document.querySelector("#products").scrollIntoView()); await page.waitForTimeout(1500);
  const card = page.locator("#products a").nth(i);
  await card.scrollIntoViewIfNeeded(); await card.hover(); await page.waitForTimeout(900);
  await page.screenshot({ path: `screenshots/v5-${name}.png` }); await ctx.close();
}
await browser.close();
