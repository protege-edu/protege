import path from "node:path";
import { chromium } from "playwright";
async function main() {
  const b = await chromium.launch({ args: ["--disable-background-timer-throttling"] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.4 });
  p.on("pageerror", (e) => console.log("[pageerror]", e.message));
  // inject a 2-hour-old save with 2 lanterns + 2 gardens and 12 fireflies
  await p.addInitScript(() => {
    localStorage.setItem("protege-haven-v1", JSON.stringify({
      flies: 12,
      lanterns: [[0.32, 0.6], [0.68, 0.58]],
      gardens: [[0.5, 0.66], [0.42, 0.72]],
      lastSeen: Date.now() - 2 * 3600 * 1000,
    }));
  });
  await p.goto("http://localhost:3000/haven", { waitUntil: "domcontentloaded", timeout: 60000 });
  await p.waitForTimeout(3200);
  await p.screenshot({ path: path.join(process.cwd(), "screenshots", "haven-welcome.png") });
  console.log("flies shown:", await p.locator('.font-bold.text-ink').first().textContent());
  await b.close();
  console.log("wrote haven-welcome");
}
void main();
