"""
Paint the MUDDLE (the whole-class boss fog) on the projector, GPU/FLUX via ComfyUI, to replace the flat SVG blob.
Two fog clouds so the Muddle can be LAYERED in code (the layer trick): the same two textures drawn at several
depths, drifting at different speeds = volumetric parallax fog, not vibe-coded circles. The code keeps the slit
eyes (the Muddle's "face", like Gloam's code-drawn face) and the dawn/firefly burst when the class beats it.

Fog is wispy, so we use the brightness->alpha trick (like the candle flame): paint on pure black, turn luminance
into transparency. The pale moonlit fog keeps its soft edges; the dark hollows read through as depth.

  venv\\Scripts\\python art\\muddle_gen.py
"""
import os
import sys

import numpy as np
from PIL import Image

sys.path.insert(0, os.path.dirname(__file__))
import comfy  # noqa: E402

OUT = os.environ.get("ART_OUT", os.path.expanduser(os.path.join("~", "ProtegeArt", "out", "muddle")))
DEST = os.path.join(os.path.dirname(__file__), "..", "public", "art", "fx")

# the Muddle = the Forgetting, a cold confusion fog. Pale moonlit grey-green/teal, dark hollows, curling wisps.
MUDDLE = (
    "a billowing cloud of pale moonlit fog and smoke, cool desaturated grey green and teal, soft curling wisps and "
    "tendrils, darker hollows deep inside, ethereal ominous mist, painterly indie video game art, Spiritfarer and Ori "
    "gouache style, soft hand painted, pure solid black background, centered, no text, no creature, no face, no eyes"
)


def fog_alpha(raw_path, out_path):
    """Brightness -> alpha: pale fog keeps soft edges, the pure-black background disappears."""
    im = np.array(Image.open(raw_path).convert("RGB")).astype(np.float32)
    lum = 0.299 * im[..., 0] + 0.587 * im[..., 1] + 0.114 * im[..., 2]
    # low floor so wispy edges survive; gentle ramp so the fog stays soft (no hard cut)
    alpha = np.clip((lum - 8) / 150 * 255, 0, 255).astype(np.uint8)
    rgba = np.dstack([im.clip(0, 255).astype(np.uint8), alpha])
    fim = Image.fromarray(rgba, "RGBA")
    a = np.array(fim)[..., 3]
    ys, xs = np.where(a > 8)
    fim = fim.crop((int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1))
    fim.save(out_path, "WEBP", quality=92, method=6)
    print("wrote", os.path.basename(out_path), fim.size)


def main():
    os.makedirs(OUT, exist_ok=True)
    os.makedirs(DEST, exist_ok=True)
    for i, seed in enumerate((7021, 7042), start=1):
        raw = os.path.join(OUT, f"muddle-{i}.png")
        comfy.run(comfy.txt2img(MUDDLE, seed=seed, width=1024, height=1024, steps=4), raw)
        fog_alpha(raw, os.path.join(DEST, f"muddle-{i}.webp"))


if __name__ == "__main__":
    main()
