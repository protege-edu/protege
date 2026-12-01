import path from "node:path";
import { chromium } from "playwright";
async function main() {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.4 });
  p.on("pageerror", (e) => console.log("[pageerror]", e.message));
  const shoot = (n: string) => p.screenshot({ path: path.join(process.cwd(), "screenshots", n) });
  await p.goto("http://localhost:3000/teachmove", { waitUntil: "domcontentloaded", timeout: 60000 });
  await p.waitForTimeout(2500);
  await shoot("tm-lie.png");
  await p.getByRole("button", { name: "CLOSER", exact: true }).click();
  await p.waitForTimeout(900);
  await shoot("tm-caught.png");
  await p.getByRole("textbox").fill("the earth is tilted on its axis, so our half leans toward the sun and the light hits more directly");
  await p.getByRole("button", { name: "Teach" }).click();
  await p.waitForTimeout(900);
  await shoot("tm-done.png");
  await b.close();
  console.log("wrote tm-lie / caught / done");
}
void main();
