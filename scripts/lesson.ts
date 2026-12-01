import path from "node:path";
import { chromium } from "playwright";
async function main() {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.4 });
  p.on("pageerror", (e) => console.log("[pageerror]", e.message));
  await p.goto("http://localhost:3000/lesson", { waitUntil: "domcontentloaded", timeout: 60000 });
  await p.waitForTimeout(2500);
  await p.mouse.move(1000, 200); // nudge parallax
  await p.waitForTimeout(400);
  await p.screenshot({ path: path.join(process.cwd(), "screenshots", "lesson-start.png") });
  await b.close();
  console.log("wrote lesson-start");
}
void main();
