// Usage: CHROME_PATH=... node scripts/screenshot-v8.mjs [baseUrl]. v8 shots (worker portal /me, demo mode) -> ./screenshots/v8-me-*.png
import { chromium } from "playwright";
const base = process.argv[2] ?? "http://localhost:5190";
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH });
for (const [tag, w, h] of [["1440", 1440, 900], ["390", 390, 844]]) {
  const ctx = await browser.newContext({ viewport: { width: w, height: h }, reducedMotion: "reduce" });
  const page = await ctx.newPage();
  page.on("pageerror", (e) => console.log("pageerror", e.message));
  await page.goto(base + "/me", { waitUntil: "load" });
  await page.getByText("Illustrative example").first().waitFor();
  await page.waitForTimeout(800);
  await page.screenshot({ path: `screenshots/v8-me-${tag}.png`, fullPage: true });
  await ctx.close();
}
await browser.close();
