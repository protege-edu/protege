"""
Paint a glass firefly jar (GPU, FLUX via ComfyUI) and cut it out, to replace the hand-drawn SVG jar.
Empty clear glass with a cork, so the dynamic code-drawn fireflies render in front of the glass and read as
inside. Two candidates (seeds) so there's a choice.

  venv\\Scripts\\python art\\jar_gen.py
"""
import os
import sys

import numpy as np
from PIL import Image
from rembg import new_session, remove

sys.path.insert(0, os.path.dirname(__file__))
import comfy  # noqa: E402

OUT = os.environ.get("ART_OUT", os.path.expanduser(os.path.join("~", "ProtegeArt", "out", "jar")))
DEST = os.path.join(os.path.dirname(__file__), "..", "public", "art", "fx")

PROMPT = (
    "a single empty clear glass jar with a small wooden cork lid, nothing inside, clean centered product shot, "
    "moody atmospheric indie video game art, Spiritfarer and Gris and Ori gouache style, soft hand-painted cel "
    "shading, cool moonlit rim light on the glass, gentle reflections, deep plain dark background, no text"
)


def main():
    os.makedirs(OUT, exist_ok=True)
    os.makedirs(DEST, exist_ok=True)
    session = new_session("isnet-general-use")
    for seed in (301, 302):
        raw = os.path.join(OUT, f"seed-{seed}.png")
        comfy.run(comfy.txt2img(PROMPT, seed=seed, width=768, height=768, steps=4), raw)
        cut = remove(Image.open(raw).convert("RGB"), session=session, post_process_mask=True)
        a = np.array(cut)[..., 3]
        ys, xs = np.where(a > 8)
        cut = cut.crop((int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1))
        out = os.path.join(DEST, f"jar-{seed}.webp")
        cut.save(out, "WEBP", quality=92, method=6)
        print("wrote", out, cut.size)


if __name__ == "__main__":
    main()
