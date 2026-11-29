/**
 * Throwaway: render every moth (and a few silhouettes) to one PNG so the art can be eyeballed and critiqued
 * without the dev server. Run: npx tsx scripts/moth-art.ts  ->  screenshots/moths.png
 */
import fs from "node:fs";
import path from "node:path";
import { chromium } from "playwright";
import { SPECIES } from "../lib/moth/catalog";
import { mothSvg } from "../lib/moth/art";

const cells = SPECIES.map(
  (m) => `<figure><div class="card ${m.rarity}">${mothSvg(m.id, { seed: 1 })}</div><figcaption>${m.name}<br><span>${m.rarity}</span></figcaption></figure>`,
).join("");
// the endless part: one species, many morphs — each catch a different colourway
const morphs = [11, 222, 3003, 40004, 505, 66, 7777, 808, 9, 1234, 5678, 90210]
  .map((seed) => `<figure><div class="card">${mothSvg("dusklet", { seed })}</div><figcaption><span>morph ${seed}</span></figcaption></figure>`)
  .join("");
const silhouettes = SPECIES.slice(0, 4)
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
  ${realisticSection()}
  <h2>species (code-drawn fallback)</h2><div class="grid">${cells}</div>
  <h2>endless morphs of ONE species (every catch a new colourway)</h2><div class="grid">${morphs}</div>
  <h2>silhouettes (not yet discovered)</h2><div class="grid">${silhouettes}</div>
</body></html>`;

// the realistic FLUX moths (if generated) shown raw + under a few endless morph filters
function morphFilter(seed: number): string {
  const hue = seed % 360;
  const sat = 0.8 + (seed % 9) / 22;
  const bri = 0.9 + (seed % 6) / 28;
  return `hue-rotate(${hue}deg) saturate(${sat.toFixed(2)}) brightness(${bri.toFixed(2)})`;
}
function realisticSection(): string {
  const dir = path.join(process.cwd(), "public", "art", "moths");
  if (!fs.existsSync(dir)) return "";
  const files = fs.readdirSync(dir).filter((f) => f.endsWith(".webp"));
  if (!files.length) return "";
  const uri = (f: string) => `data:image/webp;base64,${fs.readFileSync(path.join(dir, f)).toString("base64")}`;
  const base = files.map((f) => `<figure><div class="card"><img src="${uri(f)}" height="140"></div><figcaption>${f.replace(".webp", "")}</figcaption></figure>`).join("");
  const first = uri(files[0]);
  const morphs = [0, 60, 130, 200, 280, 330].map((seed) => `<figure><div class="card"><img src="${first}" height="140" style="filter:${morphFilter(seed)}"></div><figcaption><span>morph</span></figcaption></figure>`).join("");
  return `<h2>REALISTIC moths (local FLUX, cut out)</h2><div class="grid">${base}</div>
    <h2>endless morphs of one realistic moth</h2><div class="grid">${morphs}</div>`;
}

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
