import path from "node:path";
import { chromium } from "playwright";
async function main() {
  const b = await chromium.launch({ args: ["--disable-background-timer-throttling", "--disable-renderer-backgrounding", "--disable-backgrounding-occluded-windows"] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.4 });
  p.on("pageerror", (e) => console.log("[pageerror]", e.message));
  await p.goto("http://localhost:3000/haven", { waitUntil: "domcontentloaded", timeout: 60000 });
  await p.waitForTimeout(2600);
  await p.locator('button:has-text("Garden")').click();
  await p.mouse.click(560, 500); await p.waitForTimeout(400);
  await p.locator('button:has-text("Lantern")').click();
  for (const [x, y] of [[480, 470], [640, 470], [560, 560]]) { await p.mouse.click(x, y); await p.waitForTimeout(300); }
  // keep the page active so raf keeps ticking
  for (let i = 0; i < 24; i++) { await p.mouse.move(100 + (i % 5) * 10, 120); await p.waitForTimeout(450); }
  await p.screenshot({ path: path.join(process.cwd(), "screenshots", "haven-dead.png") });
  await b.close();
  console.log("wrote haven-dead");
}
void main();
