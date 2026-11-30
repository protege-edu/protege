// throwaway: play-test /world. npx tsx scripts/shot3.ts
import path from "node:path";
import { chromium } from "playwright";

async function main() {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5 });
  await p.goto("http://localhost:3000/world", { waitUntil: "networkidle", timeout: 60000 });
  await p.waitForTimeout(1500);
  await p.screenshot({ path: path.join(process.cwd(), "screenshots", "world-start.png") });
  // focus the world, then walk right toward the first shrine
  await p.locator('[role="application"]').click({ position: { x: 1100, y: 400 } });
  await p.keyboard.down("ArrowRight");
  await p.waitForTimeout(1600);
  await p.keyboard.up("ArrowRight");
  await p.waitForTimeout(600);
  await p.screenshot({ path: path.join(process.cwd(), "screenshots", "world-walk.png") });
  await b.close();
  console.log("wrote world-start.png + world-walk.png");
}
void main();
