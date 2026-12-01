import path from "node:path";
import { chromium } from "playwright";
async function main() {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.4 });
  p.on("console", (m) => { if (m.type() === "error") console.log("[err]", m.text()); });
  p.on("pageerror", (e) => console.log("[pageerror]", e.message));
  const shoot = (n: string) => p.screenshot({ path: path.join(process.cwd(), "screenshots", n) });
  await p.goto("http://localhost:3000/haven", { waitUntil: "domcontentloaded", timeout: 60000 });
  await p.waitForTimeout(2600);
  // place 2 lanterns (default mode)
  await p.mouse.click(360, 440); await p.waitForTimeout(500);
  await p.mouse.click(920, 400); await p.waitForTimeout(500);
  // switch to gardens, plant a couple
  await p.locator('button:has-text("Garden")').click();
  await p.mouse.click(560, 520); await p.waitForTimeout(500);
  await p.mouse.click(250, 350); await p.waitForTimeout(500);
  await p.waitForTimeout(5000); // gardens produce fireflies + emit
  await shoot("haven-econ.png");
  await b.close();
  console.log("wrote haven-econ");
}
void main();
