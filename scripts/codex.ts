// throwaway: play-test THE CODEX rewrite. npx tsx scripts/codex.ts
import path from "node:path";
import { chromium } from "playwright";

async function main() {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.5 });
  p.on("console", (m) => { if (m.type() === "error" || m.type() === "warning") console.log(`[${m.type()}]`, m.text()); });
  p.on("pageerror", (e) => console.log("[pageerror]", e.message));
  const shoot = (n: string) => p.screenshot({ path: path.join(process.cwd(), "screenshots", n) });

  await p.goto("http://localhost:3000/codex", { waitUntil: "networkidle", timeout: 60000 });
  await p.waitForTimeout(1800);
  await shoot("codex-cover.png"); // the closed tome
  await p.getByRole("button", { name: "Open the Codex" }).click();
  await p.waitForTimeout(430);
  await shoot("codex-opening.png"); // the cover swinging open on its spine
  await p.waitForTimeout(1300);
  await shoot("codex-lie.png");

  // a weak try — Gloam should defend
  await p.getByRole("textbox").fill("it's hot");
  await p.getByRole("button", { name: "Teach" }).click();
  await p.waitForTimeout(900);
  await shoot("codex-pushback.png");

  // the real explanation — the page should rewrite
  await p.getByRole("textbox").fill("the earth is tilted on its axis, so in summer our half leans toward the sun and the light hits more directly");
  await p.getByRole("button", { name: "Teach" }).click();
  await p.waitForTimeout(900);
  await shoot("codex-rewrite.png"); // mid cinematic
  await p.waitForTimeout(2200);
  await shoot("codex-true.png"); // rewritten page

  // the venture: drop into the world, hunt down the shadows, the book returns
  await p.getByRole("button", { name: "Step into the page →" }).click();
  await p.waitForTimeout(1600);
  await shoot("codex-world.png"); // inside the scene, 3 shadows + Gloam roaming
  for (let i = 0; i < 3; i++) {
    const btn = p.getByRole("button", { name: "Snuff out a shadow of the lie" }).first();
    try {
      await btn.click({ force: true, timeout: 4000 });
    } catch {
      /* shadow drifted; try next */
    }
    await p.waitForTimeout(1100);
    if (i === 1) await shoot("codex-hunt.png"); // mid-hunt, Gloam rushing over
  }
  await p.waitForTimeout(600);
  await shoot("codex-won.png"); // dawn breaks
  await p.waitForTimeout(2800);
  await shoot("codex-return.png"); // the book risen back

  await b.close();
  console.log("wrote codex: cover / lie / pushback / rewrite / true / world / won / return");
}
void main();
