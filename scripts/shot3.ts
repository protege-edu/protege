// throwaway: play-test the TOP-DOWN /world — movement, collision, encounter. npx tsx scripts/shot3.ts
import path from "node:path";
import { chromium } from "playwright";

async function main() {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5 });
  const shoot = (n: string) => p.screenshot({ path: path.join(process.cwd(), "screenshots", n) });
  const load = async () => {
    await p.goto("http://localhost:3000/world", { waitUntil: "networkidle", timeout: 60000 });
    await p.waitForTimeout(1700); // let the mask + intro settle
    await p.locator('[role="application"]').focus();
  };
  const hold = async (keys: string[], ms: number) => {
    for (const k of keys) await p.keyboard.down(k);
    await p.waitForTimeout(ms);
    for (const k of keys) await p.keyboard.up(k);
  };

  await load();
  await shoot("world-start.png");

  // roam east along the path (tests movement on walkable ground)
  await hold(["ArrowRight"], 1500);
  await shoot("world-roam.png");

  // collision: click into the centre of the left pond (world ~371,1081 => screen ~191,541 at spawn).
  // Gloam should walk up and STOP at the water's edge, not stand in the middle of the pond.
  await load();
  await p.mouse.click(191, 541);
  await p.waitForTimeout(2600);
  await shoot("world-wall.png");

  await b.close();
  console.log("wrote world-start / roam / wall");
}
void main();
