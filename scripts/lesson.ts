import path from "node:path";
import { chromium } from "playwright";
async function main() {
  const b = await chromium.launch();
  const p = await b.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.4 });
  p.on("pageerror", (e) => console.log("[pageerror]", e.message));
  const shoot = (n: string) => p.screenshot({ path: path.join(process.cwd(), "screenshots", n) });
  await p.goto("http://localhost:3000/lesson", { waitUntil: "domcontentloaded", timeout: 60000 });
  await p.waitForTimeout(2500);
  await p.getByRole("button", { name: "TIRED", exact: true }).click();
  await p.waitForTimeout(600);
  await p.getByRole("textbox").fill("the little droplets keep merging and grow heavy until they fall");
  await p.getByRole("button", { name: "Teach" }).click();
  await p.waitForTimeout(320);
  await shoot("lesson-eureka.png"); // the eureka burst mid-flight
  await b.close();
  console.log("wrote lesson-eureka");
}
void main();
