// Usage: node scripts/screenshot-v3.mjs [baseUrl]. v3 marketing shots (photos, hover, glitch) -> ./screenshots/v3-*.png
import { chromium } from "playwright";
const base = process.argv[2] ?? "http://localhost:5190";
const out = process.env.OUT ?? "screenshots";
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
const errors = [];
async function open(path, w, h, touch) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, hasTouch: !!touch });
  const page = await ctx.newPage();
  page.on("console", (m) => { if (["error", "warning"].includes(m.type())) errors.push(`${path} ${m.type()}: ${m.text()}`); });
  page.on("pageerror", (e) => errors.push(`${path} pageerror: ${e.message}`));
  await page.goto(base + path, { waitUntil: "load" });
  return { ctx, page };
}
async function scrollAll(page) {
  const h = await page.evaluate(() => document.body.scrollHeight);
  for (let y = 0; y < h; y += 400) { await page.evaluate((yy) => window.scrollTo(0, yy), y); await page.waitForTimeout(200); }
  await page.evaluate(() => window.scrollTo(0, 0)); await page.waitForTimeout(1500);
}
for (const [name, path, w] of [["home-1440", "/", 1440], ["home-390", "/", 390], ["mining", "/products/mining", 1440], ["surveillance", "/products/surveillance", 1440], ["traffic", "/products/traffic", 1440], ["emergency", "/products/emergency", 1440], ["border", "/products/border", 1440]]) {
  const { ctx, page } = await open(path, w, w < 500 ? 844 : 900);
  await scrollAll(page);
  await page.screenshot({ path: `${out}/v3-${name}.png`, fullPage: true });
  await ctx.close();
}
{ // hover on product card
  const { ctx, page } = await open("/", 1440, 900);
  await page.locator("#products").scrollIntoViewIfNeeded(); await page.evaluate(() => document.querySelector("#products").scrollIntoView()); await page.waitForTimeout(1500);
  await page.locator("#products a").nth(2).hover(); await page.waitForTimeout(800);
  await page.screenshot({ path: `${out}/v3-home-hover.png` });
  await ctx.close();
}
{ // mega menu
  const { ctx, page } = await open("/", 1440, 900);
  await page.waitForTimeout(1500);
  await page.hover("button[aria-controls=products-menu]"); await page.waitForTimeout(400);
  await page.locator("#products-menu a").nth(3).hover(); await page.waitForTimeout(700);
  await page.screenshot({ path: `${out}/v3-menu.png` });
  await ctx.close();
}
{ // glitch mid-animation: capture hero headline early
  const { ctx, page } = await open("/products/mining", 1440, 900);
  await page.waitForTimeout(120);
  await page.screenshot({ path: `${out}/v3-glitch.png`, clip: { x: 0, y: 0, width: 1440, height: 700 } });
  await ctx.close();
}
await browser.close();
console.log(errors.length ? errors.join("\n") : "no console errors/warnings");
