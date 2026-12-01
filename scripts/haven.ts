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
  await p.locator('button:has-text("Send Gloam into the dark")').click();
  await p.waitForTimeout(2400);
  await shoot("haven-fork.png"); // Gloam at the dark edge + the fork
  await p.locator('button:has-text("The deep ruins")').click();
  await p.waitForTimeout(2300);
  await shoot("haven-expresult.png"); // the result
  await b.close();
  console.log("wrote haven-fork / expresult");
}
void main();
