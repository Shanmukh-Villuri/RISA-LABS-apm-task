// End-to-end UI check with the locally installed Chrome:
// open the app -> open copilot -> ask -> wait for answer -> confirm proposed task -> verify on Tasks page.
import { chromium } from "playwright-core";

const BASE = process.env.BASE_URL ?? "http://localhost:3100";
const OUT = process.argv[2] ?? ".";
const browser = await chromium.launch({ executablePath: "C:/Program Files/Google/Chrome/Application/chrome.exe", headless: true });
const page = await browser.newPage({ viewport: { width: 1500, height: 950 } });
await page.goto(`${BASE}/campaigns?asOf=2025-03-14`);
await page.getByRole("button", { name: "Ask Growth Copilot" }).click();
const box = page.getByPlaceholder("Ask about performance");
await box.fill("Paid Social looks fine on cost per registrant. Should we keep funding it? If not, create a task for its owner to switch it to retargeting-only by 21 March.");
await box.press("Enter");
await page.getByText("Proposed action").first().waitFor({ timeout: 180_000 });
await page.screenshot({ path: `${OUT}/ui-copilot-proposal.png` });
await page.getByRole("button", { name: "Confirm" }).first().click();
await page.getByText("Confirmed and saved").first().waitFor({ timeout: 30_000 });
await page.screenshot({ path: `${OUT}/ui-copilot-confirmed.png` });
await page.goto(`${BASE}/tasks?asOf=2025-03-14`);
const found = await page.locator("div.divide-y >> text=/retargeting/i").first().isVisible().catch(() => false) || (await page.content()).includes("retargeting");
await page.screenshot({ path: `${OUT}/ui-tasks.png`, fullPage: true });
console.log("task visible on Tasks page:", found);
await browser.close();
