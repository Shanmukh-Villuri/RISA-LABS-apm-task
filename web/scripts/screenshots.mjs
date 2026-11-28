// Captures README screenshots from a running instance (default: the live deployment).
import { chromium } from "playwright-core";
const BASE = process.env.BASE_URL ?? "https://campusfest-growth-center-gules-gamma.vercel.app";
const OUT = process.argv[2] ?? "../docs/img";
const browser = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1 });
const shots = [
  ["overview", "/?asOf=2025-04-20"],
  ["overview-pre-event", "/?asOf=2025-03-14"],
  ["campaigns", "/campaigns?asOf=2025-04-20"],
  ["campaign-detail", "/campaigns/C02?asOf=2025-03-14"],
  ["decide", "/decide?asOf=2025-03-14"],
  ["strategy-bets", "/plan?asOf=2025-04-20"],
  ["tasks", "/tasks?asOf=2025-03-14"],
  ["data-editor", "/data?asOf=2025-04-20"],
  ["assumptions", "/settings"],
];
for (const [name, path] of shots) {
  await page.goto(BASE + path, { waitUntil: "networkidle" });
  await page.waitForTimeout(800);
  await page.screenshot({ path: `${OUT}/${name}.png`, fullPage: name !== "overview" && name !== "overview-pre-event" ? false : true });
  console.log("shot", name);
}
// copilot workflow
await page.goto(BASE + "/campaigns?asOf=2025-03-14", { waitUntil: "networkidle" });
await page.getByRole("button", { name: "Ask Growth Copilot" }).click();
const box = page.getByPlaceholder("Ask about performance");
await box.fill("Paid Social looks fine on cost per registrant. Should we keep funding it? If not, create a task for its owner to switch it to retargeting-only by 21 March.");
await box.press("Enter");
await page.getByText("Proposed action").first().waitFor({ timeout: 180_000 });
await page.waitForTimeout(500);
await page.screenshot({ path: `${OUT}/copilot-workflow.png` });
console.log("shot copilot-workflow (left pending; not confirmed)");
await page.getByPlaceholder("Ask about performance").fill("Which college sent us the most visitors?");
await page.getByPlaceholder("Ask about performance").press("Enter");
await page.waitForFunction(() => document.querySelectorAll(".prose-chat").length >= 2, null, { timeout: 180_000 });
await page.waitForTimeout(800);
await page.screenshot({ path: `${OUT}/copilot-data-limits.png` });
console.log("shot copilot-data-limits");
await browser.close();
