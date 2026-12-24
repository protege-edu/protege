"""Finalize the stylized candle: body-644 (flameless) -> candle-body.webp; flame-733 with its candle base cropped off -> flame.webp."""
import os

import numpy as np
from PIL import Image

OUT = os.path.expanduser(os.path.join("~", "ProtegeArt", "out", "candle2"))
DEST = os.path.join(os.path.dirname(__file__), "..", "public", "art", "fx")

Image.open(os.path.join(OUT, "body-644.webp")).save(os.path.join(DEST, "candle-body.webp"), "WEBP", quality=92, method=6)
print("wrote candle-body.webp")

# drop the candle base at the bottom of the flame roll, then tight-crop to just the flame
f = Image.open(os.path.join(OUT, "flame-733.webp")).convert("RGBA")
w, h = f.size
f = f.crop((0, 0, w, int(h * 0.82)))
a = np.array(f)[..., 3]
ys, xs = np.where(a > 12)
f = f.crop((int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1))
f.save(os.path.join(DEST, "flame.webp"), "WEBP", quality=92, method=6)
print("wrote flame.webp", f.size)
