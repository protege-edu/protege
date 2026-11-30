"""
Build the world's walkability mask from the painted top-down map.

  venv\\Scripts\\python art\\mask.py

Reads public/art/senior/overmap.webp and writes overmap-mask.png (white = walkable grass/path,
black = solid water/forest/dark). The Overworld samples it so Gloam can't walk through the pond,
the forest or the dark edges. A clearing is carved around the spawn and every place so they stay
reachable. Re-run this whenever overmap.webp changes. KEEP `PLACES` in sync with OBJECTS/START in
components/world/Overworld.tsx.
"""
import os

import numpy as np
from PIL import Image, ImageDraw, ImageFilter

BASE = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "public", "art", "senior")
MAP_W, MAP_H = 3072, 1740  # world size in Overworld.tsx
MW, MH = 480, 272  # mask resolution

# START + OBJECTS from Overworld.tsx (world coords) — a walkable clearing is carved at each
PLACES = [
    (820, 900),  # START
    (560, 660), (1000, 1060), (1560, 740), (1980, 520), (2200, 1200), (2520, 820), (2800, 1400),
]


def main():
    img = Image.open(os.path.join(BASE, "overmap.webp")).convert("RGB")
    a = np.asarray(img.resize((MW, MH))).astype(int)
    R, G, B = a[..., 0], a[..., 1], a[..., 2]
    br = (R + G + B) // 3
    water = (B > G + 6) & (br > 34)  # teal pond (cobblestone is neutral, G>=B, so it survives)
    dark = br < 15  # pitch-dark forest canopy
    block = water | dark
    block = np.asarray(Image.fromarray((block * 255).astype("uint8")).filter(ImageFilter.MaxFilter(3))) > 128
    m = Image.fromarray(((~block).astype("uint8")) * 255)

    draw = ImageDraw.Draw(m)
    for x, y in PLACES:
        cx, cy, r = x / MAP_W * MW, y / MAP_H * MH, 15
        draw.ellipse([cx - r, cy - r, cx + r, cy + r], fill=255)

    out = os.path.join(BASE, "overmap-mask.png")
    m.save(out)
    print(f"wrote {out}  walkable {round((np.asarray(m) > 127).mean() * 100, 1)}%")


if __name__ == "__main__":
    main()
