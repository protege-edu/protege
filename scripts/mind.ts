import path from "node:path";
import { chromium } from "playwright";
async function main() {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.4 });
  p.on("console", (m) => { if (m.type() === "error") console.log("[err]", m.text()); });
  p.on("pageerror", (e) => console.log("[pageerror]", e.message));
  await p.goto("http://localhost:3000/mind", { waitUntil: "domcontentloaded", timeout: 60000 });
  await p.waitForTimeout(3000);
  await p.screenshot({ path: path.join(process.cwd(), "screenshots", "mind.png") });
  await b.close();
  console.log("wrote mind.png");
}
void main();
