"""
Paint the understanding CANDLE (GPU, FLUX via ComfyUI) to replace the SVG CandleMark.
Two assets, so the flame can be a separate animated overlay (the layer trick, like Gloam's lantern):
  - candle.webp : an UNLIT cream pillar candle with a dark wick, cut out (rembg).
  - flame.webp  : a warm painted candle flame; black background turned to alpha by brightness (clean for a flame).

  venv\\Scripts\\python art\\candle_gen.py
"""
import os
import sys

import numpy as np
from PIL import Image
from rembg import new_session, remove

sys.path.insert(0, os.path.dirname(__file__))
import comfy  # noqa: E402

OUT = os.environ.get("ART_OUT", os.path.expanduser(os.path.join("~", "ProtegeArt", "out", "candle")))
DEST = os.path.join(os.path.dirname(__file__), "..", "public", "art", "fx")

CANDLE = (
    "a single short unlit cream white pillar candle with a dark burnt wick, no flame, clean centered product shot, "
    "moody atmospheric indie video game art, Spiritfarer and Gris gouache style, soft hand-painted cel shading, "
    "cool soft rim light, gentle wax texture, deep plain dark background, no text"
)
FLAME = (
    "a single glowing warm candle flame, teardrop shape, bright yellow-white core fading to orange, soft gentle "
    "glow, painted indie video game art, hand-painted, pure solid black background, centered, no candle, no text"
)


def main():
    os.makedirs(OUT, exist_ok=True)
    os.makedirs(DEST, exist_ok=True)
    session = new_session("isnet-general-use")

    # candle body -> rembg cutout
    raw = os.path.join(OUT, "candle.png")
    comfy.run(comfy.txt2img(CANDLE, seed=301, width=512, height=768, steps=4), raw)
    cut = remove(Image.open(raw).convert("RGB"), session=session, post_process_mask=True)
    a = np.array(cut)[..., 3]
    ys, xs = np.where(a > 8)
    cut = cut.crop((int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1))
    cut.save(os.path.join(DEST, "candle.webp"), "WEBP", quality=92, method=6)
    print("wrote candle.webp", cut.size)

    # flame -> brightness as alpha (clean for wispy fire; black bg disappears)
    fraw = os.path.join(OUT, "flame.png")
    comfy.run(comfy.txt2img(FLAME, seed=401, width=512, height=640, steps=4), fraw)
    im = np.array(Image.open(fraw).convert("RGB")).astype(np.float32)
    lum = (0.299 * im[..., 0] + 0.587 * im[..., 1] + 0.114 * im[..., 2])
    alpha = np.clip((lum - 18) / 170 * 255, 0, 255).astype(np.uint8)
    rgba = np.dstack([im.clip(0, 255).astype(np.uint8), alpha])
    fim = Image.fromarray(rgba, "RGBA")
    a = np.array(fim)[..., 3]
    ys, xs = np.where(a > 10)
    fim = fim.crop((int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1))
    fim.save(os.path.join(DEST, "flame.webp"), "WEBP", quality=92, method=6)
    print("wrote flame.webp", fim.size)


if __name__ == "__main__":
    main()
