"""
Generate + cut out the walkable-world props into public/art/senior/props/<name>.webp.
Painted with local FLUX.1-schnell -> rembg cutout, matching the valley. ComfyUI must be running (ONE instance).

  venv\\Scripts\\python art\\props.py            all props (skips ones already done)
  venv\\Scripts\\python art\\props.py chest       just one (re-roll a dud)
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
OUT_DIR = os.path.join(REPO, "public", "art", "senior", "props")
RAW_DIR = os.path.expanduser(os.path.join("~", "ProtegeArt", "out", "props"))
SEED = int(os.environ.get("PROP_SEED", "301"))
_session = new_session("isnet-general-use")


def cutout(src_png, out_webp, max_h=560):
    img = Image.open(src_png).convert("RGB")
    cut = remove(img, session=_session, post_process_mask=True)
    a = np.array(cut)[..., 3]
    ys, xs = np.where(a > 8)
    if len(xs) == 0:
        raise RuntimeError("rembg found nothing")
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
    items = [(k, v) for k, v in prompts.WORLD_PROPS.items() if not only or k == f"prop_{only}"]
    for key, prompt in items:
        name = key.replace("prop_", "")
        webp = os.path.join(OUT_DIR, f"{name}.webp")
        if only is None and os.path.exists(webp):
            print(f"skip {name} (exists)", flush=True)
            continue
        raw = os.path.join(RAW_DIR, f"{name}.png")
        secs = comfy.run(comfy.txt2img(prompt, seed=SEED, width=768, height=768, steps=4), raw)
        w, h = cutout(raw, webp)
        print(f"{name}: painted {secs:.0f}s, cut to {w}x{h} -> {webp}", flush=True)


if __name__ == "__main__":
    main()
