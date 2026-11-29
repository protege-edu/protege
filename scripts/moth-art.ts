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
  .board { display:grid; gap:12px; grid-template-columns:repeat(auto-fill,minmax(5rem,1fr)); max-width:560px; }
  .bcard { position:relative; border:1px solid #27372e; background:#131f1a; border-radius:12px; padding:8px; text-align:center; margin:0; }
  .bcard.dash { border-style:dashed; border-color:#27372e88; background:#0f1915; }
  .bimg { height:72px; display:grid; place-items:center; }
  .bcard.dash .bimg { opacity:.7; }
  .cap { font-size:12px; font-weight:700; color:#cbd4c9; margin-top:4px; }
  .capd { font-size:12px; color:#8a978c; margin-top:4px; }
  .badge { position:absolute; right:5px; top:5px; background:#243029; color:#9fb0a2; font-size:11px; font-weight:700; border-radius:999px; padding:1px 6px; }
  .reveal { display:flex; align-items:center; gap:12px; border:1px solid #27372e; background:#131f1a; border-radius:999px; padding:8px 20px 8px 10px; box-shadow:0 8px 24px rgb(0 0 0/.4); cursor:pointer; }
  .rorb { width:48px; height:48px; display:grid; place-items:center; border-radius:999px; }
  .rorb.rare { box-shadow:0 0 18px 2px rgb(244 198 106/.45); background:rgb(244 198 106/.08); }
  .rtext { text-align:left; display:flex; flex-direction:column; }
  .rlead { font-size:12px; color:#8a978c; }
  .rname { font-size:14px; font-weight:700; color:#cbd4c9; }
</style></head><body>
  ${revealSection()}
  ${boardSection()}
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

// the "a moth came to the light" reveal toast (common + rare-with-glow)
function revealSection(): string {
  const dir = path.join(process.cwd(), "public", "art", "moths");
  if (!fs.existsSync(dir)) return "";
  const img = (id: string, seed: number) => `<img src="data:image/webp;base64,${fs.readFileSync(path.join(dir, `${id}.webp`)).toString("base64")}" style="max-height:44px;max-width:48px;filter:${morphFilter(seed)}">`;
  const pill = (id: string, lead: string, name: string, glow: boolean) =>
    `<button class="reveal"><span class="rorb ${glow ? "rare" : ""}">${img(id, 123)}</span><span class="rtext"><span class="rlead">${lead}</span><span class="rname">${name}</span></span></button>`;
  return `<h2>the reveal (mid-lesson toast)</h2><div style="display:flex;gap:16px;flex-wrap:wrap;padding:10px 0">
    ${pill("dusklet", "a moth came to the light", "the dusklet", false)}
    ${pill("spotless", "something rare came to the light", "the spotless", true)}
  </div>`;
}

// a faithful mock of the /me board: some species caught (realistic + morph), the rest dark silhouettes
function boardSection(): string {
  const dir = path.join(process.cwd(), "public", "art", "moths");
  const has = fs.existsSync(dir) ? new Set(fs.readdirSync(dir).map((f) => f.replace(".webp", ""))) : new Set<string>();
  const caught = new Set(["dusklet", "doubter", "spotless", "quickling", "emberlet"]); // pretend the student has these
  const cells = SPECIES.map((s) => {
    if (caught.has(s.id) && has.has(s.id)) {
      const img = `data:image/webp;base64,${fs.readFileSync(path.join(dir, `${s.id}.webp`)).toString("base64")}`;
      const badge = s.id === "dusklet" ? `<span class="badge">×3</span>` : "";
      return `<figure class="bcard">${badge}<div class="bimg"><img src="${img}" style="max-height:66px;max-width:72px;filter:${morphFilter(s.id.length * 50)}"></div><figcaption class="cap">${s.name}</figcaption></figure>`;
    }
    return `<figure class="bcard dash"><div class="bimg">${mothSvg(s.id, { silhouette: true, size: 66 })}</div><figcaption class="capd">— not found —</figcaption></figure>`;
  }).join("");
  return `<h2>the board (mock of /me) — 9 moths · 5 kinds</h2>
    <div class="board">${cells}</div>`;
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
