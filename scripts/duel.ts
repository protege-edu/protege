import path from "node:path";
import { chromium } from "playwright";
async function main() {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.25 });
  p.on("console", (m) => { if (m.type() === "error") console.log("[err]", m.text()); });
  p.on("pageerror", (e) => console.log("[pageerror]", e.message));
  const shoot = (n: string) => p.screenshot({ path: path.join(process.cwd(), "screenshots", n) });
  await p.goto("http://localhost:3000/duel", { waitUntil: "networkidle", timeout: 60000 });
  await p.waitForTimeout(2500);
  await shoot("duel-warped.png");
  await p.getByRole("button", { name: "Truth wins" }).click();
  await p.waitForTimeout(2200);
  await shoot("duel-healed.png");
  await p.getByRole("button", { name: "Half true" }).click();
  await p.waitForTimeout(1600);
  await p.getByRole("button", { name: "Strike" }).click();
  await p.waitForTimeout(250);
  await shoot("duel-strike.png");
  await b.close();
  console.log("wrote duel-warped / healed / strike");
}
void main();
