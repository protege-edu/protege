/**
 * Throwaway: render every moth (and a few silhouettes) to one PNG so the art can be eyeballed and critiqued
 * without the dev server. Run: npx tsx scripts/moth-art.ts  ->  screenshots/moths.png
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { MOTHS } from "../lib/moth/catalog";
import { mothSvg } from "../lib/moth/art";

const cells = MOTHS.map(
  (m) => `<figure><div class="card ${m.rarity}">${mothSvg(m.id)}</div><figcaption>${m.name}<br><span>${m.rarity}</span></figcaption></figure>`,
).join("");
const silhouettes = MOTHS.slice(0, 4)
  .map((m) => `<figure><div class="card">${mothSvg(m.id, { silhouette: true })}</div><figcaption>— not found —</figcaption></figure>`)
  .join("");

const html = `<!doctype html><html><head><meta charset="utf8"><style>
  body { margin:0; background:#0d1613; color:#cbd4c9; font-family:system-ui; padding:28px; }
  h2 { font-weight:600; opacity:.7; font-size:14px; margin:18px 0 8px; }
  .grid { display:grid; grid-template-columns:repeat(6,1fr); gap:14px; }
  figure { margin:0; text-align:center; }
  .card { background:#131f1a; border:1px solid #1e2c25; border-radius:14px; padding:6px; display:grid; place-items:center; }
  figcaption { font-size:12px; margin-top:6px; }
  figcaption span { opacity:.5; }
</style></head><body>
  <h2>moths</h2><div class="grid">${cells}</div>
  <h2>silhouettes (not yet found)</h2><div class="grid">${silhouettes}</div>
</body></html>`;

const out = path.join(process.cwd(), "screenshots");
fs.mkdirSync(out, { recursive: true });
fs.writeFileSync(path.join(out, "moths.html"), html);

async function main() {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1100, height: 900 }, deviceScaleFactor: 2 });
  await page.setContent(html);
  await page.screenshot({ path: path.join(out, "moths.png"), fullPage: true });
  await browser.close();
  console.log("wrote screenshots/moths.png");
}
void main();
