"""
Generate the Codex plates (full-bleed, no cutout) into public/art/senior/codex/<name>.webp.
Painted with local FLUX.1-schnell. ComfyUI must be running (ONE instance).

  venv\\Scripts\\python art\\codex.py              all plates (skips ones already done)
  venv\\Scripts\\python art\\codex.py seasons_true  just one (re-roll a dud)
"""
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
import comfy  # noqa: E402
import prompts  # noqa: E402

from PIL import Image  # noqa: E402

REPO = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT_DIR = os.path.join(REPO, "public", "art", "senior", "codex")
RAW_DIR = os.path.expanduser(os.path.join("~", "ProtegeArt", "out", "codex"))
SEED = int(os.environ.get("CODEX_SEED", "720"))


def main():
    only = sys.argv[1] if len(sys.argv) > 1 else None
    os.makedirs(OUT_DIR, exist_ok=True)
    os.makedirs(RAW_DIR, exist_ok=True)
    items = [(k, v) for k, v in prompts.CODEX.items() if not only or k == f"codex_{only}"]
    for key, prompt in items:
        name = key.replace("codex_", "")
        webp = os.path.join(OUT_DIR, f"{name}.webp")
        if only is None and os.path.exists(webp):
            print(f"skip {name} (exists)", flush=True)
            continue
        raw = os.path.join(RAW_DIR, f"{name}.png")
        secs = comfy.run(comfy.txt2img(prompt, seed=SEED, width=1344, height=768, steps=4), raw)
        Image.open(raw).convert("RGB").save(webp, "WEBP", quality=90, method=6)
        print(f"{name}: painted {secs:.0f}s -> {webp}", flush=True)


if __name__ == "__main__":
    main()
