"""
Generate + cut out every moth species, into public/art/moths/<species>.webp (transparent, cropped tight).
Realistic FLUX.1-schnell specimen -> rembg cutout. ComfyUI must be running (one instance only).

  venv\\Scripts\\python art\\moths.py            all species (skips ones already done)
  venv\\Scripts\\python art\\moths.py spotless   just one (re-roll a dud; add a seed to vary it)

Each catch is recoloured into its own morph in code, so these base images stay natural.
"""
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
import comfy  # noqa: E402
import prompts  # noqa: E402

import numpy as np  # noqa: E402
from PIL import Image  # noqa: E402
from rembg import new_session, remove  # noqa: E402

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(REPO, "public", "art", "moths")
RAW_DIR = os.path.expanduser(os.path.join("~", "ProtegeArt", "out", "moths"))
SEED = int(os.environ.get("MOTH_SEED", "201"))
_session = new_session("isnet-general-use")


def cutout(src_png, out_webp, max_h=460):
    img = Image.open(src_png).convert("RGB")
    cut = remove(img, session=_session, post_process_mask=True)
    a = np.array(cut)[..., 3]
    ys, xs = np.where(a > 8)
    if len(xs) == 0:
        raise RuntimeError("rembg found no moth")
    box = (int(xs.min()) - 6, int(ys.min()) - 6, int(xs.max()) + 7, int(ys.max()) + 7)
    cut = cut.crop(box)
    if cut.height > max_h:
        cut = cut.resize((round(cut.width * max_h / cut.height), max_h), Image.LANCZOS)
    cut.save(out_webp, "WEBP", quality=92, method=6)
    return cut.width, cut.height


def main():
    only = sys.argv[1] if len(sys.argv) > 1 else None
    os.makedirs(OUT_DIR, exist_ok=True)
    os.makedirs(RAW_DIR, exist_ok=True)
    items = [(k, v) for k, v in prompts.MOTHS.items() if not only or k == f"moth_{only}"]
    for key, prompt in items:
        species = key.replace("moth_", "")
        webp = os.path.join(OUT_DIR, f"{species}.webp")
        if only is None and os.path.exists(webp):
            print(f"skip {species} (exists)", flush=True)
            continue
        raw = os.path.join(RAW_DIR, f"{species}.png")
        secs = comfy.run(comfy.txt2img(prompt, seed=SEED, width=768, height=768, steps=4), raw)
        w, h = cutout(raw, webp)
        print(f"{species}: painted in {secs:.0f}s, cut to {w}x{h} -> {webp}", flush=True)


if __name__ == "__main__":
    main()
