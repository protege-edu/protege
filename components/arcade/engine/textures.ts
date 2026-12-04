// Pre-baked radial-gradient glow textures (made once, reused everywhere) + simple sprite builders.
// These are the whole visual vocabulary: soft additive discs that bloom into light.

import type * as PixiNS from "pixi.js";

type PIXI = typeof PixiNS;

/** A soft radial glow disc. `color` is an "r,g,b" string. */
export function glowTexture(PIXI: PIXI, size: number, color: string, hardness = 0.3): PixiNS.Texture {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d")!;
  const grd = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grd.addColorStop(0, `rgba(${color},1)`);
  grd.addColorStop(hardness, `rgba(${color},0.7)`);
  grd.addColorStop(1, `rgba(${color},0)`);
  g.fillStyle = grd;
  g.fillRect(0, 0, size, size);
  return PIXI.Texture.from(c);
}

/** A ring texture (for shockwaves / supernova / blast). */
export function ringTexture(PIXI: PIXI, size: number, color: string): PixiNS.Texture {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d")!;
  const grd = g.createRadialGradient(size / 2, size / 2, size * 0.32, size / 2, size / 2, size / 2);
  grd.addColorStop(0, `rgba(${color},0)`);
  grd.addColorStop(0.7, `rgba(${color},0.9)`);
  grd.addColorStop(0.85, `rgba(${color},1)`);
  grd.addColorStop(1, `rgba(${color},0)`);
  g.fillStyle = grd;
  g.beginPath();
  g.arc(size / 2, size / 2, size / 2, 0, Math.PI * 2);
  g.fill();
  return PIXI.Texture.from(c);
}

export interface Textures {
  gloam: PixiNS.Texture;
  lantern: PixiNS.Texture;
  lanternCore: PixiNS.Texture;
  firefly: PixiNS.Texture;
  bolt: PixiNS.Texture;
  blaze: PixiNS.Texture;
  spark: PixiNS.Texture;
  shadow: PixiNS.Texture; // soft dark blob body
  shadowRim: PixiNS.Texture; // faint cold rim glow so shadows read on a dark bg
  ring: PixiNS.Texture;
  bossEye: PixiNS.Texture;
  // hand-painted creature cut-outs, loaded async in game.ts (optional so buildTextures stays sync)
  shadowSmall?: PixiNS.Texture;
  shadowBig?: PixiNS.Texture;
  bossMaw?: PixiNS.Texture;
}

export function buildTextures(PIXI: PIXI): Textures {
  return {
    gloam: glowTexture(PIXI, 96, "127,168,216", 0.42),
    lantern: glowTexture(PIXI, 128, "255,210,122", 0.28),
    lanternCore: glowTexture(PIXI, 64, "255,242,200", 0.5),
    firefly: glowTexture(PIXI, 48, "214,238,138", 0.35),
    bolt: glowTexture(PIXI, 40, "255,242,200", 0.4),
    blaze: glowTexture(PIXI, 56, "255,230,168", 0.35),
    spark: glowTexture(PIXI, 28, "255,246,216", 0.5),
    shadow: glowTexture(PIXI, 96, "20,14,30", 0.55),
    shadowRim: glowTexture(PIXI, 112, "80,70,130", 0.6),
    ring: ringTexture(PIXI, 256, "255,255,255"),
    bossEye: glowTexture(PIXI, 80, "180,90,230", 0.4),
  };
}
