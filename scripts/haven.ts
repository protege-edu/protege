import path from "node:path";
import { chromium } from "playwright";
async function main() {
  const b = await chromium.launch({ args: ["--disable-background-timer-throttling", "--disable-renderer-backgrounding"] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.4 });
  p.on("pageerror", (e) => console.log("[pageerror]", e.message));
  const shoot = (n: string) => p.screenshot({ path: path.join(process.cwd(), "screenshots", n) });
  await p.goto("http://localhost:3000/haven", { waitUntil: "domcontentloaded", timeout: 60000 });
  await p.waitForTimeout(3000);
  // plant a couple lanterns so there's a lit haven to live in
  await p.mouse.click(420, 440); await p.waitForTimeout(400);
  await p.mouse.click(820, 430); await p.waitForTimeout(400);
  await p.waitForTimeout(1500);
  await shoot("haven-alive.png"); // Gloam living in the haven
  await p.locator('button:has-text("Send Gloam into the dark")').click();
  await p.waitForTimeout(2400);
  await shoot("haven-fork2.png"); // the expedition still works
  await b.close();
  console.log("wrote haven-alive / fork2");
}
void main();
