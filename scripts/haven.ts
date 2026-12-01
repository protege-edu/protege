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
  await shoot("haven-start.png");
  await p.waitForTimeout(9000); // let the dark tide creep in
  await shoot("haven-tide.png");
  const spots = [[320, 440], [900, 420], [560, 540], [1000, 300], [200, 320]];
  for (const [x, y] of spots) { await p.mouse.click(x, y); await p.waitForTimeout(600); }
  await p.waitForTimeout(700);
  await shoot("haven-grown.png"); // dark pushed back, sanctuary lit
  await b.close();
  console.log("wrote haven-start / tide / grown");
}
void main();
