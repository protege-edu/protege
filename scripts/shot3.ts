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

  // --- interaction: fresh load => Gloam at START(820,900), so the chest(1000,1060) is at screen ~(820,520) ---
  await load();
  await p.mouse.click(820, 520);
  await p.waitForTimeout(2100); // Gloam walks there and stops on it
  await shoot("world-near.png"); // prompt showing
  await p.locator('[role="application"]').focus();
  await p.keyboard.press("Enter");
  await p.waitForTimeout(340);
  await shoot("world-zoom.png"); // camera diving in + warm flash + firefly burst
  await p.waitForTimeout(950);
  await shoot("world-enter.png"); // the threshold storybook card

  // Step inside should start a real lesson at /play/[id]
  await p.getByRole("button", { name: "Step inside" }).click();
  await p.waitForTimeout(2500);
  await shoot("world-after.png");
  console.log("after Step inside, url =", p.url());

  await b.close();
  console.log("wrote world-start / roam / near / enter");
}
void main();
