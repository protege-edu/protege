// The "My Gloam" card: a shareable portrait of your Gloam and what you made it — the one artifact that leaves
// the app and brings a friend back (bet #3). Drawn with the Canvas 2D API (no dependencies), so it exports as a
// PNG and shares anywhere. A night valley, your Gloam glowing in it, the title it calls you, and what you taught.

export interface CardData {
  nickname: string;
  level: number;
  /** the title Gloam calls you (null before the first idea) */
  title: string | null;
  callsMeLabel: string;
  taughtLabel: string;
  /** the ideas to show off (newest/clearest first); we draw up to 5 */
  ideas: string[];
  /** where a friend goes to get their own — printed on the card so it can spread */
  url: string;
  tone: "light" | "dark";
  /** real font-family strings read from the live page, so the card wears the app's type */
  fonts: { display: string; body: string };
}

/** Just the bits of the age's Gloam rig the card needs: the painted body, its lantern, and the face to draw on top
 *  (the body art has no face — the app draws Gloam's eyes in code, so the card must too, or Gloam looks blank). */
export interface CardRig {
  body: { src: string; w: number; h: number };
  lantern: { lit: string };
  face: {
    eyes: [[number, number], [number, number]];
    eyeR: [number, number];
    sclera: string;
    iris: string;
    irisDark: string;
    irisR: number;
    cheeks?: [[number, number], [number, number]];
    cheekColor?: string;
    cheekR?: number;
    mouth?: [number, number];
    mouthW?: number;
    mouthColor?: string;
  };
}

function loadImg(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

/** Draw the card into `canvas`. Returns once images are loaded and the frame is painted. */
export async function drawGloamCard(canvas: HTMLCanvasElement, data: CardData, rig: CardRig | null): Promise<void> {
  const W = 1080;
  const H = 1350; // a clean 4:5 share portrait
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const dark = data.tone !== "light";

  // ---- sky ----
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  if (dark) {
    sky.addColorStop(0, "#0a0a1c");
    sky.addColorStop(0.5, "#141033");
    sky.addColorStop(1, "#0b0a18");
  } else {
    sky.addColorStop(0, "#1a2540");
    sky.addColorStop(0.55, "#394b73");
    sky.addColorStop(1, "#6a5a7a");
  }
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // ---- stars (a steady scatter, seeded so the card is the same each time) ----
  let seed = 1337;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  ctx.save();
  for (let i = 0; i < 90; i++) {
    const x = rnd() * W;
    const y = rnd() * H * 0.62;
    const r = rnd() * 1.8 + 0.4;
    ctx.globalAlpha = 0.25 + rnd() * 0.6;
    ctx.fillStyle = "#fef7e0";
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // ---- ground silhouette ----
  const groundY = H * 0.5;
  ctx.fillStyle = dark ? "#07060f" : "#241f33";
  ctx.beginPath();
  ctx.moveTo(0, groundY + 40);
  for (let x = 0; x <= W; x += 60) {
    const h = Math.sin(x * 0.012) * 26 + Math.sin(x * 0.03 + 2) * 14;
    ctx.lineTo(x, groundY + 40 - h);
  }
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fill();

  // ---- Gloam: a warm glow + the painted body + its FACE (drawn in code) + its lantern light ----
  const body = rig ? await loadImg(rig.body.src) : null;
  const lantern = rig ? await loadImg(rig.lantern.lit) : null;
  const cx = W / 2;
  const cy = groundY - 16;
  // the lantern glow (gold = understanding; here it's the Gloam you grew)
  const glow = ctx.createRadialGradient(cx, cy - 60, 10, cx, cy - 60, 300);
  glow.addColorStop(0, "rgba(255,214,130,0.55)");
  glow.addColorStop(0.4, "rgba(255,196,110,0.22)");
  glow.addColorStop(1, "rgba(255,196,110,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(cx - 340, cy - 380, 680, 680);
  if (body && rig) {
    const bh = 360;
    const bw = (rig.body.w / rig.body.h) * bh;
    const x0 = cx - bw / 2;
    const y0 = cy - bh;
    ctx.drawImage(body, x0, y0, bw, bh);
    // map a point in the body painting's own pixels onto the card
    const sx = bw / rig.body.w;
    const sy = bh / rig.body.h;
    const el = (px: number, py: number, rx: number, ry: number, fill: string, alpha = 1) => {
      ctx.globalAlpha = alpha;
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.ellipse(x0 + px * sx, y0 + py * sy, rx * sx, ry * sy, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
    };
    const f = rig.face;
    // cheeks (a soft blush), behind the eyes
    if (f.cheeks && f.cheekColor && f.cheekR) for (const [cxp, cyp] of f.cheeks) el(cxp, cyp, f.cheekR, f.cheekR * 0.8, f.cheekColor, 0.5);
    // eyes: sclera, iris looking straight down a touch, a bright catchlight — this is what makes Gloam read as alive
    const [erx, ery] = f.eyeR;
    for (const [exp, eyp] of f.eyes) {
      el(exp, eyp, erx, ery, f.sclera);
      el(exp, eyp + ery * 0.12, erx * 0.82 * f.irisR, ery * 0.92 * f.irisR, f.iris);
      el(exp, eyp + ery * 0.2, erx * 0.5 * f.irisR, ery * 0.6 * f.irisR, f.irisDark);
      el(exp - erx * 0.28, eyp - ery * 0.3, erx * 0.2, ery * 0.22, "#ffffff", 0.9);
    }
    // a small, content mouth
    if (f.mouth && f.mouthW && f.mouthColor) el(f.mouth[0], f.mouth[1] + 4, f.mouthW * 0.5, f.mouthW * 0.26, f.mouthColor, 0.85);
    if (lantern) {
      const lh = bh * 0.3;
      const lw = (lantern.width / lantern.height) * lh;
      ctx.drawImage(lantern, cx - lw / 2 + bw * 0.22, cy - bh - lh * 0.35, lw, lh);
    }
  }

  // ---- a soft panel behind the words ----
  const panelY = H * 0.53;
  const panel = ctx.createLinearGradient(0, panelY - 40, 0, H);
  panel.addColorStop(0, "rgba(10,9,20,0)");
  panel.addColorStop(0.18, "rgba(10,9,20,0.78)");
  panel.addColorStop(1, "rgba(10,9,20,0.95)");
  ctx.fillStyle = panel;
  ctx.fillRect(0, panelY - 40, W, H - panelY + 40);

  // ---- words (a running cursor, so nothing ever collides, and ideas are capped to what fits) ----
  ctx.textAlign = "center";
  const gold = "#ffd27a";
  const ink = "#f1ecdf";
  const dim = "#a9a2c0";
  const footerY = H - 48;
  let y = panelY + 58;

  // headline: "{nickname} & Gloam"
  ctx.fillStyle = ink;
  ctx.font = `700 72px ${data.fonts.display}`;
  ctx.fillText(`${data.nickname} & Gloam`, cx, y);
  y += 54;

  // level, in gold (understanding)
  ctx.fillStyle = gold;
  ctx.font = `700 32px ${data.fonts.body}`;
  ctx.fillText(`level ${data.level}`, cx, y);
  y += 64;

  // the title Gloam calls you
  if (data.title) {
    ctx.fillStyle = dim;
    ctx.font = `700 24px ${data.fonts.body}`;
    ctx.fillText(data.callsMeLabel.toUpperCase(), cx, y);
    y += 50;
    ctx.fillStyle = ink;
    ctx.font = `italic 700 44px ${data.fonts.display}`;
    const lines = wrapCenter(ctx, data.title, cx, y, W - 180, 48);
    y += lines * 48 + 42;
  }

  // what you taught — a column of ideas, capped to what fits above the footer
  const room = Math.max(0, footerY - 36 - (y + 44));
  const maxIdeas = Math.min(5, Math.floor(room / 42) + 1);
  const ideas = data.ideas.filter(Boolean).slice(0, Math.max(0, maxIdeas));
  if (ideas.length) {
    ctx.fillStyle = dim;
    ctx.font = `700 24px ${data.fonts.body}`;
    ctx.fillText(data.taughtLabel.toUpperCase(), cx, y);
    y += 46;
    ctx.fillStyle = ink;
    ctx.font = `400 30px ${data.fonts.body}`;
    for (const idea of ideas) {
      wrapCenter(ctx, `✦ ${idea}`, cx, y, W - 140, 38, 1);
      y += 42;
    }
  }

  // ---- footer: where a friend gets their own ----
  ctx.fillStyle = dim;
  ctx.font = `700 26px ${data.fonts.body}`;
  ctx.fillText(data.url, cx, footerY);
}

// ───────────────────────────────────────────────────────────────────────────
// THE TELL card — the spread artifact for the public daily. It carries TODAY'S
// TAKE (the curiosity hook — a friend reads "cereal is a soup" and has to argue),
// your result, the identity tag Gloam gave you (the "this is so me" flex), and a
// REDACTED one-liner — your actual sentence is never shown, so a friend has to
// play to find their own. That redaction is the whole engine: like Wordle's grid,
// it proves you played and dares them to beat you without spoiling the answer.

export interface TellCardData {
  claim: string; // today's take — the hook
  dayLabel: string; // e.g. "Dec 10"
  cracked: boolean;
  roasted: boolean;
  conviction: number; // where Gloam's conviction ended up
  tagLabel: string; // the kind of mind it called you, e.g. "Poetic"
  wordCount: number; // length of your line, so the redaction looks like your sentence (never the words)
  angleGlyphs: string[]; // the three angle glyphs
  chosenIndex: number; // which angle you took (highlighted)
  url: string; // where a friend gets today's take
  fonts: { display: string; body: string };
}

/** The round, lantern-lit creature, drawn in code so the card needs no image assets (it's the public toy).
 *  Centre at (cx, cy) in its own ~150-unit space scaled by `s`; cracked = wide eyes + a lantern flared gold. */
function drawTellGloam(ctx: CanvasRenderingContext2D, cx: number, cy: number, s: number, cracked: boolean): void {
  const gold = "#f4b740";
  // lantern glow — a soft gold bloom that flares when Gloam cracks
  const lx = cx + 42 * s;
  const ly = cy - 56 * s;
  const glow = ctx.createRadialGradient(lx, ly, 4, lx, ly, (cracked ? 150 : 90) * s);
  glow.addColorStop(0, cracked ? "rgba(255,226,150,0.85)" : "rgba(244,183,64,0.35)");
  glow.addColorStop(1, "rgba(244,183,64,0)");
  ctx.fillStyle = glow;
  ctx.fillRect(lx - 160 * s, ly - 160 * s, 320 * s, 320 * s);
  // lantern: stalk, housing, flame (lit gold when cracked, dim otherwise)
  ctx.strokeStyle = "#7c6f4a";
  ctx.lineWidth = 2.5 * s;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(cx + 26 * s, cy - 50 * s);
  ctx.lineTo(cx + 34 * s, cy - 62 * s);
  ctx.stroke();
  roundRect(ctx, cx + 30 * s, cy - 68 * s, 22 * s, 26 * s, 5 * s);
  ctx.fillStyle = "#2b2a1e";
  ctx.fill();
  ctx.strokeStyle = "#8c7d52";
  ctx.lineWidth = 1.5 * s;
  ctx.stroke();
  roundRect(ctx, cx + 36 * s, cy - 62 * s, 10 * s, 14 * s, 2 * s);
  ctx.fillStyle = cracked ? "#fff0c2" : "#6a6350";
  ctx.fill();
  // body + belly
  ctx.fillStyle = "#e9772f";
  ctx.beginPath();
  ctx.ellipse(cx, cy, 44 * s, 42 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = "#f7f1e2";
  ctx.beginPath();
  ctx.ellipse(cx, cy + 8 * s, 30 * s, 28 * s, 0, 0, Math.PI * 2);
  ctx.fill();
  // face — smug half-lids when it held, wide eyes when it cracked
  ctx.strokeStyle = "#1c130a";
  ctx.fillStyle = "#1c130a";
  if (cracked) {
    for (const ex of [-14, 14]) {
      ctx.beginPath();
      ctx.arc(cx + ex * s, cy - 12 * s, 7 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      ctx.arc(cx + (ex + 2) * s, cy - 14 * s, 2 * s, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#1c130a";
    }
    // a small, caught-off-guard mouth
    ctx.fillStyle = "#5c2a16";
    ctx.beginPath();
    ctx.ellipse(cx, cy + 4 * s, 6 * s, 8 * s, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.lineWidth = 3.5 * s;
    for (const ex of [-14, 14]) {
      ctx.beginPath();
      ctx.moveTo(cx + (ex - 7) * s, cy - 11 * s);
      ctx.quadraticCurveTo(cx + ex * s, cy - 16 * s, cx + (ex + 7) * s, cy - 11 * s);
      ctx.stroke();
    }
    ctx.strokeStyle = "#3a2412";
    ctx.lineWidth = 3 * s;
    ctx.beginPath();
    ctx.moveTo(cx - 8 * s, cy + 2 * s);
    ctx.quadraticCurveTo(cx, cy + 6 * s, cx + 8 * s, cy + 1 * s);
    ctx.stroke();
  }
  void gold;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

/** Draw THE TELL share card. Self-contained (code Gloam, no rig), 4:5 portrait. */
export async function drawTellCard(canvas: HTMLCanvasElement, data: TellCardData): Promise<void> {
  const W = 1080;
  const H = 1350;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const cx = W / 2;
  const gold = "#f4b740";
  const ink = "#f1ecff";
  const dim = "#8a7fb8";

  // sky
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, "#070611");
  sky.addColorStop(0.55, "#0f0c22");
  sky.addColorStop(1, "#080713");
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);
  // a faint gold wash from the top, echoing the page
  const wash = ctx.createRadialGradient(cx, -40, 20, cx, -40, 760);
  wash.addColorStop(0, "rgba(244,183,64,0.10)");
  wash.addColorStop(1, "rgba(244,183,64,0)");
  ctx.fillStyle = wash;
  ctx.fillRect(0, 0, W, H * 0.6);
  // seeded stars
  let seed = 8;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  for (let i = 0; i < 70; i++) {
    const x = rnd() * W;
    const y = rnd() * H * 0.5;
    ctx.globalAlpha = 0.2 + rnd() * 0.5;
    ctx.fillStyle = "#efe9ff";
    ctx.beginPath();
    ctx.arc(x, y, rnd() * 1.6 + 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // header: wordmark + date
  ctx.textAlign = "left";
  ctx.fillStyle = ink;
  ctx.font = `600 40px ${data.fonts.display}`;
  ctx.fillText("the tell", 72, 92);
  ctx.textAlign = "right";
  ctx.fillStyle = dim;
  ctx.font = `600 26px ${data.fonts.body}`;
  ctx.fillText(data.dayLabel.toLowerCase(), W - 72, 90);

  // Gloam, up top
  drawTellGloam(ctx, cx - 18, 310, 2.0, data.cracked);

  // the take — the curiosity hook, centred and big
  ctx.textAlign = "center";
  ctx.fillStyle = ink;
  ctx.font = `600 64px ${data.fonts.display}`;
  let y = 470;
  const claimLines = wrapCenter(ctx, data.claim, cx, y, W - 180, 72, 3);
  y += claimLines * 72 + 44;

  // result badge
  const held = !data.cracked;
  ctx.fillStyle = held ? dim : gold;
  ctx.font = `700 30px ${data.fonts.body}`;
  ctx.fillText(held ? "GLOAM HELD FIRM" : data.roasted ? "I CRACKED GLOAM — IT ROASTED ME BACK" : "I CRACKED GLOAM", cx, y);
  y += 30;

  // conviction bar
  const barW = 420;
  const barX = cx - barW / 2;
  y += 24;
  roundRect(ctx, barX, y, barW, 12, 6);
  ctx.fillStyle = "#1c1730";
  ctx.fill();
  const fill = Math.max(0, Math.min(100, data.conviction)) / 100;
  if (fill > 0) {
    roundRect(ctx, barX, y, Math.max(12, barW * fill), 12, 6);
    ctx.fillStyle = held ? gold : "#7a6f9c";
    ctx.fill();
  }
  y += 70;

  // the identity tag — the flex
  ctx.fillStyle = dim;
  ctx.font = `600 26px ${data.fonts.body}`;
  ctx.fillText("gloam called me", cx, y);
  y += 60;
  ctx.fillStyle = gold;
  ctx.font = `600 58px ${data.fonts.display}`;
  ctx.fillText(data.tagLabel, cx, y);
  y += 78;

  // the REDACTED move — proof you played, no spoiler. Word-shaped blocks across up to two rows so it reads as a
  // censored sentence (not a progress bar): a friend sees you had a line and has to play to find their own.
  ctx.fillStyle = dim;
  ctx.font = `600 22px ${data.fonts.body}`;
  ctx.fillText("MY ONE LINE", cx, y);
  y += 38;
  const words = Math.max(5, Math.min(18, data.wordCount));
  const widths = Array.from({ length: words }, (_, i) => 30 + (((i * 2654435761) >>> 0) % 78)); // deterministic, varied
  const maxRowW = W - 220;
  const gap = 12;
  const rows: number[][] = [[]];
  let rowW = 0;
  for (const w of widths) {
    if (rowW + w + gap > maxRowW && rows[rows.length - 1].length) {
      rows.push([]);
      rowW = 0;
    }
    rows[rows.length - 1].push(w);
    rowW += w + gap;
  }
  ctx.fillStyle = "rgba(244,183,64,0.20)";
  for (const row of rows.slice(0, 2)) {
    const total = row.reduce((a, w) => a + w + gap, -gap);
    let bx = cx - total / 2;
    for (const w of row) {
      roundRect(ctx, bx, y, w, 20, 6);
      ctx.fill();
      bx += w + gap;
    }
    y += 30;
  }
  y += 40;

  // angle glyph row — which way you went in
  const glyphN = data.angleGlyphs.length;
  const spacing = 70;
  const startX = cx - ((glyphN - 1) * spacing) / 2;
  data.angleGlyphs.forEach((g, i) => {
    const chosen = i === data.chosenIndex;
    ctx.fillStyle = chosen ? gold : "rgba(138,127,184,0.5)";
    ctx.font = `${chosen ? 44 : 34}px ${data.fonts.body}`;
    ctx.fillText(g, startX + i * spacing, y);
  });

  // footer
  ctx.fillStyle = dim;
  ctx.font = `600 28px ${data.fonts.body}`;
  ctx.fillText(`today's take · ${data.url}`, cx, H - 64);
}

/** Centre-wrap a short string to at most `maxLines`, so a long title or idea never spills off the card.
 *  Returns how many lines were drawn (so the caller can advance its cursor). */
function wrapCenter(ctx: CanvasRenderingContext2D, text: string, cx: number, y: number, maxW: number, lineH: number, maxLines = 2): number {
  const words = text.split(" ");
  const lines: string[] = [];
  let line = "";
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxW && line) {
      lines.push(line);
      line = w;
    } else line = test;
  }
  if (line) lines.push(line);
  let shown = lines.slice(0, maxLines);
  // if we clipped, trim the last shown line with an ellipsis so it reads as "there's more"
  if (lines.length > maxLines && shown.length) {
    let last = shown[shown.length - 1];
    while (last.length > 1 && ctx.measureText(`${last}…`).width > maxW) last = last.slice(0, -1);
    shown = [...shown.slice(0, -1), `${last}…`];
  }
  shown.forEach((l, i) => ctx.fillText(l, cx, y + i * lineH));
  return shown.length;
}
