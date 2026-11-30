// throwaway: screenshot a live dev-server page. npx tsx scripts/shot.ts <path> <out>
import path from "node:path";
import { chromium } from "playwright";

async function main() {
  const url = `http://localhost:3000${process.argv[2] ?? "/practice"}`;
  const out = path.join(process.cwd(), "screenshots", process.argv[3] ?? "shot.png");
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1366, height: 768 }, deviceScaleFactor: 1.5 });
  await p.goto(url, { waitUntil: "networkidle", timeout: 60000 });
  await p.waitForTimeout(4500); // let Pixi paint the valley + start the fireflies
  await p.screenshot({ path: out });
  await b.close();
  console.log("wrote", out);
}
void main();
