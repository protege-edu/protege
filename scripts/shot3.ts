// throwaway: play-test the TOP-DOWN /world. npx tsx scripts/shot3.ts
import path from "node:path";
import { chromium } from "playwright";

async function main() {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5 });
  const shoot = (n: string) => p.screenshot({ path: path.join(process.cwd(), "screenshots", n) });
  const load = async () => {
    await p.goto("http://localhost:3000/world", { waitUntil: "networkidle", timeout: 60000 });
    await p.waitForTimeout(1500);
    await p.locator('[role="application"]').focus();
  };

  // --- arrival: the valley waking from the dark ---
  await p.goto("http://localhost:3000/world", { waitUntil: "networkidle", timeout: 60000 });
  await p.waitForTimeout(550);
  await shoot("world-arrive.png"); // mid fade-up from black
  await p.waitForTimeout(1600);
  await p.locator('[role="application"]').focus();

  // --- roam shot: camera-follow + scenery as Gloam walks ---
  await shoot("world-start.png");
  await p.keyboard.down("ArrowRight");
  await p.keyboard.down("ArrowUp");
  await p.waitForTimeout(650);
  await shoot("world-roam.png");
  await p.keyboard.up("ArrowRight");
  await p.keyboard.up("ArrowUp");

  // --- interaction: fresh load => Gloam dead-centre, so the chest (world 1040,860) is at screen (400,420) ---
  await load();
  await p.mouse.click(400, 420);
  await p.waitForTimeout(1900); // Gloam walks there and stops on it
  await shoot("world-near.png"); // prompt showing
  await p.locator('[role="application"]').focus();
  await p.keyboard.press("Enter");
  await p.waitForTimeout(320);
  await shoot("world-enter.png"); // camera diving in + warm flash + firefly burst

  await b.close();
  console.log("wrote world-start / roam / near / enter");
}
void main();
