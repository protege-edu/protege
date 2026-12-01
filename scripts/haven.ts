import path from "node:path";
import { chromium } from "playwright";
async function main() {
  const b = await chromium.launch({ args: ["--disable-background-timer-throttling"] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.4 });
  p.on("pageerror", (e) => console.log("[pageerror]", e.message));
  await p.addInitScript(() => localStorage.removeItem("protege-haven-v1"));
  await p.goto("http://localhost:3000/haven", { waitUntil: "domcontentloaded", timeout: 60000 });
  await p.waitForTimeout(3000);
  // a lantern in the core
  await p.mouse.click(760, 440); await p.waitForTimeout(500);
  // pick moth grove, place in the dark edges (far from light)
  await p.locator('button:has-text("Moth grove")').click();
  await p.mouse.click(180, 330); await p.waitForTimeout(500);
  await p.mouse.click(1080, 320); await p.waitForTimeout(500);
  await p.waitForTimeout(1500);
  await p.screenshot({ path: path.join(process.cwd(), "screenshots", "haven-grove.png") });
  await b.close();
  console.log("wrote haven-grove");
}
void main();
