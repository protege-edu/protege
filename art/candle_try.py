"""Throwaway: candidate rolls for a FLAMELESS stylized candle body + an ISOLATED stylized flame. Pick the clean ones."""
import os
import sys

import numpy as np
from PIL import Image
from rembg import new_session, remove

sys.path.insert(0, os.path.dirname(__file__))
import comfy  # noqa: E402

OUT = os.path.expanduser(os.path.join("~", "ProtegeArt", "out", "candle2"))
os.makedirs(OUT, exist_ok=True)
session = new_session("isnet-general-use")

BODY = (
    "a tall chunky melting cream wax pillar candle standing alone, cold and unlit, no flame, no fire, no glow, "
    "just a tiny short black wick stub on top, stylized hand-painted indie video game art, Spiritfarer and Gris "
    "storybook style, painterly soft shading, smooth simple shapes, plain solid black background, centered, not photorealistic"
)
FLAME = (
    "a single small candle flame hovering alone in empty black space, nothing below it, no candle, no wax, no holder, "
    "warm yellow-white core fading to orange, stylized hand-painted indie video game flame, painterly, soft glow, "
    "pure solid black background, centered, not photorealistic"
)

for seed in (611, 622, 633, 644):
    raw = os.path.join(OUT, f"body-{seed}.png")
    comfy.run(comfy.txt2img(BODY, seed=seed, width=448, height=768, steps=4), raw)
    cut = remove(Image.open(raw).convert("RGB"), session=session, post_process_mask=True)
    a = np.array(cut)[..., 3]
    ys, xs = np.where(a > 8)
    cut.crop((int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1)).save(os.path.join(OUT, f"body-{seed}.webp"), "WEBP", quality=90, method=6)
    print("body", seed)

for seed in (711, 722, 733, 744):
    raw = os.path.join(OUT, f"flame-{seed}.png")
    comfy.run(comfy.txt2img(FLAME, seed=seed, width=448, height=576, steps=4), raw)
    im = np.array(Image.open(raw).convert("RGB")).astype(np.float32)
    lum = 0.299 * im[..., 0] + 0.587 * im[..., 1] + 0.114 * im[..., 2]
    alpha = np.clip((lum - 18) / 170 * 255, 0, 255).astype(np.uint8)
    rgba = np.dstack([im.clip(0, 255).astype(np.uint8), alpha])
    fim = Image.fromarray(rgba, "RGBA")
    a = np.array(fim)[..., 3]
    ys, xs = np.where(a > 12)
    fim.crop((int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1)).save(os.path.join(OUT, f"flame-{seed}.webp"), "WEBP", quality=90, method=6)
    print("flame", seed)
