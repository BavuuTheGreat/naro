// Usage: CHROME_PATH=... node scripts/screenshot-v7.mjs [baseUrl]. v7 shots (Ovoo dashboard, demo mode) -> ./screenshots/v7-*.png
import { chromium } from "playwright";
const base = process.argv[2] ?? "http://localhost:5190";
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
async function open(w, h) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h } });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => console.log("pageerror", e.message));
  await page.goto(base + "/app/mining", { waitUntil: "load" });
  await page.getByText("Demo data").first().waitFor();
  await page.waitForTimeout(2500);
  return { ctx, page };
}
for (const [tag, w, h] of [["1440", 1440, 900], ["390", 390, 844]]) {
  const { ctx, page } = await open(w, h);
  await page.screenshot({ path: `screenshots/v7-ovoo-${tag}.png`, fullPage: true });
  await page.getByRole("button", { name: "Explain this risk" }).first().click();
  await page.getByRole("heading", { name: /Recommendation/i }).waitFor();
  await page.locator("textarea").fill("Close the zone until the dust is below the limit.");
  await page.locator("#recommendation").scrollIntoViewIfNeeded();
  await page.waitForTimeout(500);
  await page.screenshot({ path: `screenshots/v7-ovoo-explain-${tag}.png`, fullPage: true });
  await page.getByLabel("Purpose").selectOption("incident_investigation");
  await page.waitForTimeout(800);
  await page.screenshot({ path: `screenshots/v7-ovoo-error-${tag}.png`, fullPage: true });
  await ctx.close();
}
await browser.close();
