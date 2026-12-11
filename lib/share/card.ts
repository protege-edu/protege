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
  lantern: { lit: string; dark?: string };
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
// THE TELL card — the spread artifact for the public daily. It's a little
// collectible: today's valley, your Gloam in it, the take (the hook — a friend
// reads "cereal is a soup" and has to argue), the tag it gave you (the flex), and
// your line REDACTED into word blocks (proof you played, no spoiler). When you
// crack Gloam, its lantern guts out and the valley blooms gold — the light leaves
// its smug certainty and spreads across the world. That bloom is the whole story.

const CARD = {
  soot: "#16211b",
  moss: "#23402f",
  mossDeep: "#1b3324",
  lichen: "#8faf8a",
  lantern: "#f4b740",
  rosehip: "#d4596e",
  rosehipDeep: "#a83a50",
  ember: "#c8682a",
  mist: "#e8ede3",
  ink: "#e4ebe2",
  dim: "#9fb2a8",
};

export interface TellCardData {
  claim: string; // today's take — the hook
  dayLabel: string; // e.g. "Dec 10"
  cracked: boolean;
  roasted: boolean;
  title: string; // the one-of-a-kind title Gloam crowned you with, e.g. "Grand Vizier of Self-Refuting Silence"
  wordCount: number; // length of your line, so the redaction looks like your sentence (never the words)
  angleGlyphs: string[]; // the three angle glyphs
  chosenIndex: number; // which angle you took (highlighted)
  url: string; // where a friend gets today's take
  fonts: { display: string; body: string };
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

/** A smooth wavy hill ridge from a baseline down to the card bottom. Seeded sine sum, so it never looks generated. */
function ridge(ctx: CanvasRenderingContext2D, W: number, H: number, baseY: number, amp: number, phase: number, fill: string): void {
  ctx.fillStyle = fill;
  ctx.beginPath();
  ctx.moveTo(0, baseY);
  for (let x = 0; x <= W; x += 24) {
    const y = baseY + Math.sin(x * 0.0055 + phase) * amp + Math.sin(x * 0.015 + phase * 2) * amp * 0.4;
    ctx.lineTo(x, y);
  }
  ctx.lineTo(W, H);
  ctx.lineTo(0, H);
  ctx.closePath();
  ctx.fill();
}

/** Gloam, faithful to the real rig: rosehip body, a curly stalk holding its lantern, mist eyes with soot pupils.
 *  Smug (half-lids, flat mouth, bright lantern) when it held; wide-eyed with a guttered lantern when you cracked it. */
function drawRigGloam(ctx: CanvasRenderingContext2D, cx: number, feetY: number, h: number, cracked: boolean): void {
  // the real Gloam SVG lives in a 260-wide, ~312-tall box; map that box so its feet (y≈284) land on feetY
  const s = h / 312;
  const bw = 260 * s;
  ctx.save();
  ctx.translate(cx - bw / 2, feetY - 284 * s);
  ctx.scale(s, s);

  // lantern glow (behind everything) — bright gold when certain, a cold dim coal when cracked
  if (!cracked) {
    const g = ctx.createRadialGradient(154, 64, 6, 154, 64, 150);
    g.addColorStop(0, "rgba(244,183,64,0.85)");
    g.addColorStop(0.45, "rgba(244,183,64,0.28)");
    g.addColorStop(1, "rgba(244,183,64,0)");
    ctx.fillStyle = g;
    ctx.fillRect(0, -80, 310, 300);
  }

  // feet + soft shadow
  ctx.fillStyle = "rgba(0,0,0,0.3)";
  ctx.beginPath();
  ctx.ellipse(130, 288, 62, 9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = CARD.rosehipDeep;
  for (const fx of [106, 154]) {
    ctx.beginPath();
    ctx.ellipse(fx, 279, 17, 9, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // stalk
  ctx.strokeStyle = CARD.lichen;
  ctx.lineWidth = 7;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(130, 156);
  ctx.bezierCurveTo(127, 132, 150, 128, 148, 108);
  ctx.bezierCurveTo(147, 98, 151, 92, 154, 88);
  ctx.stroke();

  // lantern housing + flame
  ctx.fillStyle = CARD.mossDeep;
  roundRect(ctx, 142, 34, 24, 8, 2.5);
  ctx.fill();
  ctx.fillStyle = cracked ? "#39312a" : CARD.lantern;
  ctx.beginPath();
  ctx.ellipse(154, 64, 19, 23, 0, 0, Math.PI * 2);
  ctx.fill();
  if (!cracked) {
    ctx.fillStyle = "rgba(255,240,194,0.9)";
    ctx.beginPath();
    ctx.ellipse(154, 60, 8, 11, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    // one last ember clinging on
    ctx.fillStyle = CARD.ember;
    ctx.beginPath();
    ctx.arc(154, 70, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = CARD.mossDeep;
  roundRect(ctx, 145, 85, 18, 6, 2);
  ctx.fill();

  // body
  ctx.fillStyle = CARD.rosehip;
  ctx.beginPath();
  ctx.moveTo(130, 150);
  ctx.bezierCurveTo(184, 150, 210, 186, 210, 222);
  ctx.bezierCurveTo(210, 260, 178, 282, 130, 282);
  ctx.bezierCurveTo(82, 282, 50, 260, 50, 222);
  ctx.bezierCurveTo(50, 186, 76, 150, 130, 150);
  ctx.closePath();
  ctx.fill();

  // mitts
  ctx.fillStyle = CARD.rosehipDeep;
  for (const mx of [54, 206]) {
    ctx.beginPath();
    ctx.ellipse(mx, 244, 11, 17, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // eyes
  for (const ex of [106, 154]) {
    ctx.fillStyle = CARD.mist;
    ctx.beginPath();
    ctx.ellipse(ex, 208, 17, 20, 0, 0, Math.PI * 2);
    ctx.fill();
    // pupil: wide and high when cracked (startled), normal when smug
    ctx.fillStyle = CARD.soot;
    ctx.beginPath();
    ctx.arc(ex, cracked ? 206 : 212, cracked ? 11 : 9.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = CARD.mist;
    ctx.beginPath();
    ctx.arc(ex - 3.2, (cracked ? 206 : 212) - 3, 3.2, 0, Math.PI * 2);
    ctx.fill();
    if (!cracked) {
      // smug half-lid sliding down from the top
      ctx.fillStyle = CARD.rosehip;
      roundRect(ctx, ex - 18, 188, 36, 12, 4);
      ctx.fill();
    }
  }

  // brows — smug (inner-down) when held, raised when cracked
  ctx.strokeStyle = CARD.soot;
  ctx.lineWidth = 6.5;
  ctx.lineCap = "round";
  const browY = cracked ? 176 : 184;
  ctx.beginPath();
  if (cracked) {
    ctx.moveTo(96, browY + 4);
    ctx.lineTo(116, browY - 2);
    ctx.moveTo(144, browY - 2);
    ctx.lineTo(164, browY + 4);
  } else {
    ctx.moveTo(96, browY - 3);
    ctx.lineTo(116, browY + 3);
    ctx.moveTo(144, browY + 3);
    ctx.lineTo(164, browY - 3);
  }
  ctx.stroke();

  // mouth — flat smug line, or a small caught-off-guard O
  ctx.fillStyle = CARD.soot;
  ctx.strokeStyle = CARD.soot;
  if (cracked) {
    ctx.beginPath();
    ctx.ellipse(130, 250, 9, 12, 0, 0, Math.PI * 2);
    ctx.fill();
  } else {
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(116, 248);
    ctx.quadraticCurveTo(130, 244, 144, 248);
    ctx.stroke();
  }

  ctx.restore();
}

/** Paint the REAL rig Gloam onto the card: the FLUX-painted body + its lantern image (lit when it held firm,
 *  guttered dark when you cracked it) + the face drawn in code (the body art has no face). This is the same
 *  craft the app ships; the code Gloam below is only a fallback when no rig is available. */
async function paintRigGloam(ctx: CanvasRenderingContext2D, rig: CardRig, cx: number, feetY: number, bodyH: number, cracked: boolean): Promise<void> {
  const body = await loadImg(rig.body.src);
  const lanternSrc = cracked && rig.lantern.dark ? rig.lantern.dark : rig.lantern.lit;
  const lantern = await loadImg(lanternSrc);
  const bw = (rig.body.w / rig.body.h) * bodyH;
  const x0 = cx - bw / 2;
  const y0 = feetY - bodyH;

  // lantern geometry (the stalk curls up and to the left on this rig)
  const lh = bodyH * 0.34;
  const lw = lantern ? (lantern.width / lantern.height) * lh : lh;
  const lx = cx - bw * 0.26 - lw / 2;
  const ly = y0 - lh * 0.5;
  const flameX = lx + lw * 0.5;
  const flameY = ly + lh * 0.5;

  // gold glow behind the lantern when it still burns
  if (!cracked) {
    const g = ctx.createRadialGradient(flameX, flameY, 8, flameX, flameY, bodyH * 0.6);
    g.addColorStop(0, "rgba(244,183,64,0.8)");
    g.addColorStop(0.45, "rgba(244,183,64,0.22)");
    g.addColorStop(1, "rgba(244,183,64,0)");
    ctx.fillStyle = g;
    ctx.fillRect(flameX - bodyH * 0.6, flameY - bodyH * 0.6, bodyH * 1.2, bodyH * 1.2);
  }

  // the curly stalk from the head up to the lantern hook
  ctx.strokeStyle = "#8c5a32";
  ctx.lineWidth = Math.max(5, bodyH * 0.025);
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(cx + bw * 0.04, y0 + bodyH * 0.06);
  ctx.quadraticCurveTo(cx - bw * 0.02, y0 - lh * 0.1, flameX, flameY + lh * 0.3);
  ctx.stroke();

  if (body) ctx.drawImage(body, x0, y0, bw, bodyH);

  // face in code, mapped from the body art's own pixels onto the card
  const sx = bw / rig.body.w;
  const sy = bodyH / rig.body.h;
  const el = (px: number, py: number, rx: number, ry: number, fill: string, alpha = 1) => {
    ctx.globalAlpha = alpha;
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.ellipse(x0 + px * sx, y0 + py * sy, rx * sx, ry * sy, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1;
  };
  const f = rig.face;
  if (f.cheeks && f.cheekColor && f.cheekR) for (const [cxp, cyp] of f.cheeks) el(cxp, cyp, f.cheekR, f.cheekR * 0.8, f.cheekColor, 0.5);
  const [erx, ery] = f.eyeR;
  const wide = cracked ? 1.15 : 1; // eyes go wide when you catch it off guard
  const gazeY = cracked ? -ery * 0.1 : ery * 0.12; // smug looks down a touch; cracked looks up
  for (const [exp, eyp] of f.eyes) {
    el(exp, eyp, erx, ery, f.sclera);
    el(exp, eyp + gazeY, erx * 0.82 * f.irisR * wide, ery * 0.92 * f.irisR * wide, f.iris);
    el(exp, eyp + gazeY + ery * 0.08, erx * 0.5 * f.irisR * wide, ery * 0.6 * f.irisR * wide, f.irisDark);
    el(exp - erx * 0.28, eyp + gazeY - ery * 0.3, erx * 0.2, ery * 0.22, "#ffffff", 0.9);
  }
  if (f.mouth && f.mouthW && f.mouthColor) {
    if (cracked) el(f.mouth[0], f.mouth[1] + 4, f.mouthW * 0.32, f.mouthW * 0.4, f.mouthColor, 0.9);
    else el(f.mouth[0], f.mouth[1] + 4, f.mouthW * 0.5, f.mouthW * 0.24, f.mouthColor, 0.85);
  }

  if (lantern) ctx.drawImage(lantern, lx, ly, lw, lh);
}

/** Draw THE TELL share card. Uses the real painted rig Gloam when given one; falls back to a code Gloam. 4:5 portrait. */
export async function drawTellCard(canvas: HTMLCanvasElement, data: TellCardData, rig: CardRig | null = null): Promise<void> {
  const W = 1080;
  const H = 1350;
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  const cx = W / 2;
  const cracked = data.cracked;

  // ---- sky: soot → moss, warmer when the valley blooms ----
  const sky = ctx.createLinearGradient(0, 0, 0, H);
  sky.addColorStop(0, CARD.soot);
  sky.addColorStop(0.55, cracked ? "#2b4a35" : "#1a2b22");
  sky.addColorStop(1, cracked ? "#3a5a40" : CARD.mossDeep);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, H);

  // stars (seeded)
  let seed = 24;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  for (let i = 0; i < 64; i++) {
    const x = rnd() * W;
    const y = rnd() * H * 0.46;
    ctx.globalAlpha = 0.18 + rnd() * 0.5;
    ctx.fillStyle = CARD.mist;
    ctx.beginPath();
    ctx.arc(x, y, rnd() * 1.5 + 0.4, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // ---- the valley: three layered ridges, warming when cracked ----
  const feetY = 775;
  ridge(ctx, W, H, 720, 34, 0.4, cracked ? "#2c4a37" : "#223a2c");
  ridge(ctx, W, H, 760, 30, 2.1, cracked ? CARD.moss : "#1f3528");
  ridge(ctx, W, H, feetY, 22, 4.6, cracked ? "#315a3f" : CARD.mossDeep);
  if (cracked) {
    // crest lights + fireflies when the valley blooms
    ctx.strokeStyle = "rgba(244,183,64,0.5)";
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let x = 0; x <= W; x += 24) {
      const y = 760 + Math.sin(x * 0.0055 + 2.1) * 30 + Math.sin(x * 0.015 + 4.2) * 12;
      if (x === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    for (let i = 0; i < 9; i++) {
      ctx.globalAlpha = 0.5 + rnd() * 0.4;
      ctx.fillStyle = CARD.lantern;
      ctx.beginPath();
      ctx.arc(120 + rnd() * (W - 240), 560 + rnd() * 220, 3, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // ---- Gloam standing in the valley (the real painted rig when we have it) ----
  if (rig) await paintRigGloam(ctx, rig, cx, feetY, 330, cracked);
  else drawRigGloam(ctx, cx, feetY, 300, cracked);

  // ---- header ----
  ctx.textAlign = "left";
  ctx.fillStyle = CARD.ink;
  ctx.font = `600 40px ${data.fonts.display}`;
  ctx.fillText("the tell", 72, 92);
  ctx.textAlign = "right";
  ctx.fillStyle = CARD.dim;
  ctx.font = `600 26px ${data.fonts.body}`;
  ctx.fillText(data.dayLabel.toLowerCase(), W - 72, 90);

  // ---- the take, up in the sky (the curiosity hook) ----
  ctx.textAlign = "center";
  ctx.fillStyle = CARD.ink;
  ctx.font = `600 58px ${data.fonts.display}`;
  wrapCenter(ctx, data.claim, cx, 230, W - 200, 66, 3);

  // ---- a scrim so the words read over the valley floor ----
  const panelY = 880;
  const panel = ctx.createLinearGradient(0, panelY - 60, 0, H);
  panel.addColorStop(0, "rgba(13,18,15,0)");
  panel.addColorStop(0.16, "rgba(13,18,15,0.82)");
  panel.addColorStop(1, "rgba(13,18,15,0.97)");
  ctx.fillStyle = panel;
  ctx.fillRect(0, panelY - 60, W, H - panelY + 60);

  let y = panelY + 40;

  // ---- verdict badge ----
  const verdict = cracked ? (data.roasted ? "CRACKED — IT ROASTED ME BACK" : "CRACKED GLOAM") : "GLOAM HELD FIRM";
  ctx.font = `700 26px ${data.fonts.body}`;
  const vw = ctx.measureText(verdict).width + 56;
  if (cracked) {
    ctx.fillStyle = CARD.lantern;
    roundRect(ctx, cx - vw / 2, y - 30, vw, 46, 23);
    ctx.fill();
    ctx.fillStyle = CARD.soot;
  } else {
    ctx.strokeStyle = CARD.dim;
    ctx.lineWidth = 2;
    roundRect(ctx, cx - vw / 2, y - 30, vw, 46, 23);
    ctx.stroke();
    ctx.fillStyle = CARD.dim;
  }
  ctx.fillText(verdict, cx, y);
  y += 90;

  // ---- the hero: the one-of-a-kind title Gloam crowned you with (wraps, since every title is bespoke) ----
  ctx.fillStyle = CARD.dim;
  ctx.font = `600 24px ${data.fonts.body}`;
  ctx.fillText("GLOAM CROWNS ME", cx, y);
  y += 60;
  ctx.fillStyle = CARD.lantern;
  const big = data.title.length > 24 ? 46 : 62;
  ctx.font = `600 ${big}px ${data.fonts.display}`;
  const tl = wrapCenter(ctx, data.title, cx, y, W - 160, big + 8, 2);
  y += (tl - 1) * (big + 8) + 56;

  // ---- the REDACTED line: proof you played, no spoiler. Word-shaped blocks across up to two rows. ----
  ctx.fillStyle = CARD.dim;
  ctx.font = `600 22px ${data.fonts.body}`;
  ctx.fillText("MY ONE LINE", cx, y);
  y += 36;
  const words = Math.max(5, Math.min(18, data.wordCount));
  const widths = Array.from({ length: words }, (_, i) => 30 + (((i * 2654435761) >>> 0) % 78));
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
  ctx.fillStyle = "rgba(244,183,64,0.22)";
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
  y += 44;

  // ---- angle glyph row — which way you went in ----
  const glyphN = data.angleGlyphs.length;
  const spacing = 72;
  const startX = cx - ((glyphN - 1) * spacing) / 2;
  data.angleGlyphs.forEach((g, i) => {
    const chosen = i === data.chosenIndex;
    ctx.fillStyle = chosen ? CARD.lantern : "rgba(143,175,138,0.5)";
    ctx.font = `${chosen ? 46 : 34}px ${data.fonts.body}`;
    ctx.fillText(g, startX + i * spacing, y);
  });

  // ---- footer ----
  ctx.fillStyle = CARD.dim;
  ctx.font = `600 28px ${data.fonts.body}`;
  ctx.fillText(`today's take · ${data.url}`, cx, H - 60);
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
