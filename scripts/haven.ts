import path from "node:path";
import { chromium } from "playwright";
async function main() {
  const b = await chromium.launch({ args: ["--disable-background-timer-throttling"] });
  const p = await b.newPage({ viewport: { width: 1280, height: 720 }, deviceScaleFactor: 1.4 });
  p.on("pageerror", (e) => console.log("[pageerror]", e.message));
  const shoot = (n: string) => p.screenshot({ path: path.join(process.cwd(), "screenshots", n) });
  await p.addInitScript(() => localStorage.removeItem("protege-haven-v1"));
  await p.goto("http://localhost:3000/haven", { waitUntil: "domcontentloaded", timeout: 60000 });
  await p.waitForTimeout(3000);
  await shoot("haven-ui.png"); // fresh HUD + build picker
  // place lanterns -> cost should escalate
  for (const [x, y] of [[360, 440], [560, 430], [760, 440]]) { await p.mouse.click(x, y); await p.waitForTimeout(400); }
  await shoot("haven-escalate.png"); // picker shows a higher lantern cost now
  // expedition fork UI + risky
  await p.locator('button:has-text("Send Gloam into the dark")').click();
  await p.waitForTimeout(2400);
  await shoot("haven-expui.png"); // cleaner fork with costs
  console.log("fireflies before risky:", await p.locator("span.font-bold.text-ink").first().textContent());
  await p.locator('button:has-text("The deep ruins")').click();
  await p.waitForTimeout(2300);
  await shoot("haven-expresult.png");
  console.log("fireflies after risky:", await p.locator("span.font-bold.text-ink").first().textContent());
  await b.close();
  console.log("wrote haven-ui/escalate/expui/expresult");
}
void main();
