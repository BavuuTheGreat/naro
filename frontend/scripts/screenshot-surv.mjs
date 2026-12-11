// Usage: node scripts/screenshot-surv.mjs [baseUrl]. Saves screenshots/surv-*.png, prints console errors.
import { chromium } from "playwright";

const base = process.argv[2] ?? "http://localhost:5192";
const browser = await chromium.launch({ executablePath: process.env.CHROME_PATH, args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const errors = [];
const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
const page = await ctx.newPage();
page.on("console", (m) => { if (["error", "warning"].includes(m.type())) errors.push(`[${page.url()}] ${m.type()}: ${m.text()}`); });
page.on("pageerror", (e) => errors.push(`[${page.url()}] pageerror: ${e.message}`));
const shot = async (name, path, wait = 3500, full = false, act) => {
  await page.goto(base + path, { waitUntil: "load" });
  await page.waitForTimeout(wait);
  if (act) await act();
  await page.screenshot({ path: `screenshots/surv-${name}.png`, fullPage: full });
};
await shot("launcher", "/app", 1200);
await shot("mining", "/app/mining", 3000);
await shot("overview", "/app/surveillance", 4500);
await shot("overview-select", "/app/surveillance", 3000, false, async () => { await page.locator("ul button[aria-pressed]").first().click(); await page.waitForTimeout(1500); });
await shot("cameras", "/app/surveillance/cameras", 4000);
await shot("cameras-expanded", "/app/surveillance/cameras", 3000, false, async () => { await page.getByRole("button", { name: /Expand CAM-UB-014/ }).click(); await page.waitForTimeout(1500); });
await shot("incidents", "/app/surveillance/incidents", 3500);
await shot("incidents-dispatch", "/app/surveillance/incidents", 2500, false, async () => { await page.getByRole("button", { name: /Dispatch/ }).first().click(); await page.waitForTimeout(500); });
await shot("investigation-gate", "/app/surveillance/investigation", 1500);
await shot("investigation", "/app/surveillance/investigation", 1500, false, async () => {
  await page.getByRole("button", { name: /CASE-2041/ }).click();
  await page.locator("textarea").fill("Burglary series review, ticket 7731");
  await page.getByRole("button", { name: "Open case" }).last().click();
  await page.waitForTimeout(3500);
  await page.locator("[data-node]").first().click();
  await page.waitForTimeout(800);
});
await shot("rural", "/app/surveillance/rural", 4000);
await shot("audit", "/app/surveillance/audit", 1500);
await browser.close();
console.log(errors.length ? errors.join("\n") : "no console errors/warnings");
