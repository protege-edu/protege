// throwaway: play-test /world in BOTH directions. npx tsx scripts/shot3.ts
import path from "node:path";
import { chromium } from "playwright";

async function main() {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5 });
  await p.goto("http://localhost:3000/world", { waitUntil: "networkidle", timeout: 60000 });
  await p.waitForTimeout(1500);
  const shoot = (n: string) => p.screenshot({ path: path.join(process.cwd(), "screenshots", n) });
  await p.locator('[role="application"]').focus();
  // walk RIGHT, capture mid-stride
  await p.keyboard.down("ArrowRight");
  await p.waitForTimeout(1300);
  await shoot("world-right.png");
  await p.keyboard.up("ArrowRight");
  await p.waitForTimeout(400);
  // walk LEFT, capture mid-stride (this is the one that looked broken)
  await p.keyboard.down("ArrowLeft");
  await p.waitForTimeout(900);
  await shoot("world-left.png");
  await p.keyboard.up("ArrowLeft");
  await b.close();
  console.log("wrote world-right.png + world-left.png");
}
void main();
