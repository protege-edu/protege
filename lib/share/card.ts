// The "My Gloam" card: a shareable portrait of your Gloam and what you made it — the one artifact that leaves
// the app and brings a friend back (bet #3). Drawn with the Canvas 2D API, so it exports as a PNG and shares
// anywhere. A night valley, your Gloam glowing in it, the title it calls you, what you taught — and a QR a friend
// can just point a phone at (the spread loop: a shared screenshot is one scan from getting their own Gloam).
import QRCode from "qrcode";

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

  // ---- the painted night valley behind Gloam (the real app art, lit by its lantern — not a flat gradient) ----
  let seed = 1337;
  const rnd = () => ((seed = (seed * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff);
  // the painted night valley is the senior (dark) world; a light-tone card keeps the painted gradient sky
  const valley = dark ? await loadImg("/art/senior/journey-0-dark.webp") : null;
  if (valley) {
    const vr = Math.max(W / valley.width, (H * 0.76) / valley.height);
    const vw = valley.width * vr;
    const vh = valley.height * vr;
    ctx.drawImage(valley, (W - vw) / 2, H * 0.5 - vh * 0.5, vw, vh);
  } else {
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, dark ? "#0a0a1c" : "#1a2540");
    sky.addColorStop(1, dark ? "#0b0a18" : "#6a5a7a");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, W, H);
  }
  const groundY = H * 0.5;
  // night grade: deepen the top and bottom so the stars read and the words below have contrast
  const grade = ctx.createLinearGradient(0, 0, 0, H);
  grade.addColorStop(0, "rgba(7,14,11,0.5)");
  grade.addColorStop(0.28, "rgba(7,14,11,0.06)");
  grade.addColorStop(0.6, "rgba(6,11,9,0.4)");
  grade.addColorStop(1, "rgba(5,10,8,0.97)");
  ctx.fillStyle = grade;
  ctx.fillRect(0, 0, W, H);
  const vig = ctx.createRadialGradient(W / 2, H * 0.4, H * 0.18, W / 2, H * 0.52, H * 0.72);
  vig.addColorStop(0, "transparent");
  vig.addColorStop(1, "rgba(4,9,7,0.72)");
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);

  // ---- stars in the upper sky ----
  ctx.save();
  for (let i = 0; i < 70; i++) {
    const x = rnd() * W;
    const y = rnd() * H * 0.4;
    const r = rnd() * 1.7 + 0.4;
    ctx.globalAlpha = 0.2 + rnd() * 0.55;
    ctx.fillStyle = "#fef7e0";
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

  // ---- fireflies drifting in the valley behind Gloam ----
  ctx.save();
  for (let i = 0; i < 20; i++) {
    const x = rnd() * W;
    const y = H * (0.33 + rnd() * 0.22);
    const r = 1.4 + rnd() * 2;
    ctx.globalAlpha = 0.3 + rnd() * 0.5;
    ctx.fillStyle = "#ffcf8a";
    ctx.shadowColor = "#ffcf8a";
    ctx.shadowBlur = 10 + rnd() * 10;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();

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
  // leave a band at the bottom for the url + a scannable QR; the url label sits just above the QR
  const qrSize = 150;
  const qrTop = H - 24 - qrSize;
  const footerY = qrTop - 20;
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
    ctx.font = `400 30px ${data.fonts.body}`;
    // each idea you taught Gloam is a little lit candle (the painted flame), not a plain bullet
    const flame = await loadImg("/art/fx/flame.webp");
    for (const idea of ideas) {
      const fh = 28;
      const fw = flame ? (flame.width / flame.height) * fh : 0;
      const label = idea.length > 34 ? `${idea.slice(0, 33)}…` : idea;
      const tw = ctx.measureText(label).width;
      const x0 = cx - (fw + 12 + tw) / 2;
      if (flame) ctx.drawImage(flame, x0, y - fh + 3, fw, fh);
      ctx.textAlign = "left";
      ctx.fillStyle = ink;
      ctx.fillText(label, x0 + fw + 12, y);
      ctx.textAlign = "center";
      y += 44;
    }
  }

  // ---- footer: where a friend gets their own — the url, and a QR of it to just scan ----
  ctx.fillStyle = dim;
  ctx.font = `700 26px ${data.fonts.body}`;
  ctx.fillText(data.url, cx, footerY);
  // the QR encodes the full site; a cream quiet-zone keeps it scannable on the dark card. Best-effort: if it fails,
  // the printed url still carries the card.
  try {
    const qrSrc = await QRCode.toDataURL(`https://${data.url}`, { margin: 2, width: qrSize, color: { dark: "#101a16", light: "#f3eedd" } });
    const qrImg = await loadImg(qrSrc);
    if (qrImg) ctx.drawImage(qrImg, cx - qrSize / 2, qrTop, qrSize, qrSize);
  } catch {
    // no QR this time; the url text above still tells a friend where to go
  }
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
