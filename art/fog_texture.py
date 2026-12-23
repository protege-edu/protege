"""
Bake a seamless, horizontally-tileable volumetric FOG texture (soft wisps, transparent PNG/WebP) for the living
valleys. Pure numpy + PIL (no GPU, deterministic). Drifted in code it reads as real volumetric mist, far richer
than a flat gradient, and costs nothing to animate (just translate a repeating texture).

  venv\\Scripts\\python art\\fog_texture.py
"""
import os
import numpy as np
from PIL import Image

W, H = 2048, 560
rng = np.random.default_rng(7)


def value_noise_tileable(w, h, gx, gy):
    """smooth value noise on a gx x gy grid, seamless in X (the right edge wraps to the left)."""
    g = rng.random((gy + 1, gx + 1)).astype(np.float32)
    g[:, -1] = g[:, 0]  # wrap X so the texture tiles horizontally
    xs = np.linspace(0, gx, w, endpoint=False)
    ys = np.linspace(0, gy, h, endpoint=False)
    x0 = xs.astype(int)
    y0 = ys.astype(int)
    fx = (xs - x0)[None, :]
    fy = (ys - y0)[:, None]
    sx = fx * fx * (3 - 2 * fx)  # smoothstep
    sy = fy * fy * (3 - 2 * fy)
    v00 = g[y0[:, None], x0[None, :]]
    v10 = g[y0[:, None], x0[None, :] + 1]
    v01 = g[y0[:, None] + 1, x0[None, :]]
    v11 = g[y0[:, None] + 1, x0[None, :] + 1]
    a = v00 * (1 - sx) + v10 * sx
    b = v01 * (1 - sx) + v11 * sx
    return a * (1 - sy) + b * sy


# fractal fog: a few octaves of tileable noise
fog = np.zeros((H, W), np.float32)
amp = 0.6
for gx, gy in [(6, 3), (12, 6), (24, 10), (48, 18)]:
    fog += amp * value_noise_tileable(W, H, gx, gy)
    amp *= 0.5
fog = (fog - fog.min()) / (fog.max() - fog.min())
fog = np.clip((fog - 0.46) * 2.3, 0, 1)  # soft wisps with gaps

# fade top and bottom so the band melts into the scene
vert = np.clip(np.sin(np.linspace(0, np.pi, H)) ** 1.2, 0, 1)[:, None]
alpha = (fog * vert * 175).astype(np.uint8)
rgb = np.full((H, W, 3), 206, np.uint8)  # soft cool white-grey
img = np.dstack([rgb.astype(np.uint8), alpha])

out_dir = os.path.join("public", "art", "fx")
os.makedirs(out_dir, exist_ok=True)
out = os.path.join(out_dir, "fog.webp")
Image.fromarray(img, "RGBA").save(out, "WEBP", quality=88, method=6)
print("wrote", out, img.shape)
