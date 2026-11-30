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

  // --- roam shot: walk right, deep into the forest half, to show the bigger world ---
  await shoot("world-start.png");
  await p.keyboard.down("ArrowRight");
  await p.waitForTimeout(2000);
  await shoot("world-roam.png");
  await p.keyboard.up("ArrowRight");

  // --- encounter: walk to the shadow-doubt (world 1560,740), which starts off-screen right. Two click-hops. ---
  await load();
  await p.mouse.click(1150, 280); // hop 1: walk right so the foe comes on screen
  await p.waitForTimeout(2000);
  await p.mouse.click(870, 280); // hop 2: walk onto the foe
  await p.waitForTimeout(2000);
  await shoot("world-near.png"); // the doubt looms + its prompt
  await p.locator('[role="application"]').focus();
  await p.keyboard.press("Enter");
  await p.waitForTimeout(340);
  await shoot("world-zoom.png"); // camera diving in + firefly burst
  await p.waitForTimeout(950);
  await shoot("world-enter.png"); // the combat intro card

  // Banish it should start the real lesson at /play/[id]
  await p.getByRole("button", { name: "Banish it" }).click();
  await p.waitForTimeout(2500);
  await shoot("world-after.png");
  console.log("after Banish it, url =", p.url());

  await b.close();
  console.log("wrote world-start / roam / near / enter");
}
void main();
