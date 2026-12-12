// Usage: CHROME_PATH=... node scripts/screenshot-v7.mjs [baseUrl]. v7 shots (Ovoo dashboard, demo mode) -> ./screenshots/v7-*.png
// Reduced motion (GlitchText renders final text); viewport-sized shots per section so sticky header and sidebar render live.
import { chromium } from "playwright";
const base = process.argv[2] ?? "http://localhost:5190";
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
const shot = async (page, name) => { await page.waitForTimeout(400); await page.screenshot({ path: `screenshots/v7-ovoo-${name}.png` }); };
const to = (page, sel) => page.evaluate((s) => document.querySelector(s).scrollIntoView({ block: "start" }), sel);
for (const [tag, w, h] of [["1440", 1440, 900], ["390", 390, 844]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, reducedMotion: "reduce" });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => console.log("pageerror", e.message));
  await page.goto(base + "/app/mining", { waitUntil: "load" });
  await page.getByText("Demo data").first().waitFor();
  await page.waitForTimeout(2500);
  await shot(page, `${tag}`);
  await to(page, "#incidents"); await shot(page, `incidents-${tag}`);
  await to(page, "#alerts");
  await page.getByRole("button", { name: /Explain this risk/ }).first().click();
  await page.getByRole("heading", { name: /Recommendation/i }).waitFor();
  await page.locator("textarea").fill("Close the zone until the dust is below the limit.");
  await to(page, "#recommendation"); await page.evaluate(() => window.scrollBy(0, -70)); await shot(page, `explain-${tag}`);
  await page.getByLabel("Purpose").selectOption("incident_investigation");
  await page.evaluate(() => window.scrollTo(0, 0)); await shot(page, `error-${tag}`);
  await ctx.close();
}
await browser.close();
