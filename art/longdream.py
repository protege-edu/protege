"""
Bespoke GPU art for "The Long Dream" (the Gloam RPG at /gloam), painted with local FLUX.1-schnell.
Tuned to the GAME's palette (indigo/violet/blue-black + lantern gold), not the teal valley.

  venv\\Scripts\\python art\\longdream.py bg      3 dreamscape backgrounds (1344x768)
  venv\\Scripts\\python art\\longdream.py card    3 card-face textures (768x1024)

Candidates land in ~/ProtegeArt/out/<name>/seed-<n>.png for review; the chosen ones get graded
and copied into public/art/senior/longdream/ (seed noted), so every asset is reproducible.
"""
import argparse
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
import comfy  # noqa: E402

STYLE = (
    "hand-painted digital matte painting, gouache and oil brushwork, visible painterly brush strokes, "
    "soft edges, rich textured canvas, cinematic indie game concept art in the style of Spiritfarer and "
    "Studio Ghibli night scenes, deep indigo, violet and blue-black palette with warm gold accents, "
    "atmospheric perspective, volumetric mist, masterpiece, highly detailed, no text, no watermark, no people, no animals"
)

# The dreamscape behind the three lanes: a vast nocturnal valley of forgetting, violet aurora bleeding
# down from above, a lonely warm glow far below (Gloam), drifting gold motes. Empty centre for the UI.
BG = (
    "a vast surreal dreamscape at night, an endless valley of deep indigo and violet mist, "
    "layered dream mountains dissolving into fog on the horizon, a slow sea of drifting luminous gold motes "
    "like floating embers, a faint aurora of pale violet light bleeding down from the top of the sky like "
    "something slowly being forgotten, a single lonely warm golden glow far below in the centre, "
    "cold indigo-black shadows, deep and dreamlike, empty open centre foreground, " + STYLE
)

# A painted card face: a tall luminous nebula texture, bright at the top fading to deep dark at the bottom,
# deliberately near-neutral so the game can tint it to each element's colour.
CARD = (
    "a tall vertical abstract painted texture, luminous swirling dream nebula and mist, "
    "soft painterly vertical gradient glowing pale at the top and fading to deep dark indigo at the bottom, "
    "ethereal fog, faint floating particles of light, delicate filigree of light, no objects, no horizon, " + STYLE
)

# A memory-lamp: a small painted paper lantern (echoing Gloam's own) that each taught idea becomes on the shelf.
# One warm, glowing lantern, centred on a flat dark field so it can be cut out; the game brightens/dims it by steadiness.
LAMP = (
    "a single small round paper lantern with a dark metal cap and a short hook, glowing warm golden from within, "
    "soft warm light spilling from its paper, floating gently, centered, front view, "
    "hand-painted digital illustration, gouache and oil brushwork, soft painterly shading, rich texture, "
    "Spiritfarer and Studio Ghibli style, masterpiece, highly detailed, no text, no watermark, no people, "
    "isolated on a plain flat solid very dark indigo background"
)

OUT = os.environ.get("ART_OUT", os.path.expanduser(os.path.join("~", "ProtegeArt", "out")))


def gen(name, prompt, w, h, seeds):
    for s in seeds:
        path = os.path.join(OUT, name, f"seed-{s}.png")
        secs = comfy.run(comfy.txt2img(prompt, seed=s, width=w, height=h, steps=4), path)
        print(f"{path}  ({secs:.0f}s)", flush=True)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("which", choices=["bg", "card", "lamp"])
    a = ap.parse_args()
    if a.which == "bg":
        gen("dream_bg", BG, 1344, 768, [101, 102, 103])
    elif a.which == "lamp":
        gen("lamp", LAMP, 768, 768, [301, 302, 303])
    else:
        gen("card_face", CARD, 768, 1024, [201, 202, 203])
