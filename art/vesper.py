"""
Bespoke GPU art for VESPER (the nightmare world at /dream), painted with local FLUX.1-schnell.
One painterly nightmare WORLD per director `form`, so the live scene composites PAINTED art (not
procedural gradients). Nocturnal, dreamlike, menace palette, with an open centre for Gloam + the UI.

  venv\\Scripts\\python art\\vesper.py maze     a corridor nightmare (1344x768)
  venv\\Scripts\\python art\\vesper.py all      every form

Candidates land in ~/ProtegeArt/out/vesper_<form>/seed-<n>.png for review; the chosen ones get graded
and copied into public/art/senior/vesper/ (seed noted), so every asset is reproducible.
"""
import argparse
import os
import sys

sys.path.insert(0, os.path.dirname(__file__))
import comfy  # noqa: E402

STYLE = (
    "hand-painted digital matte painting, gouache and oil brushwork, visible painterly brush strokes, "
    "soft edges, rich textured canvas, cinematic indie game concept art in the style of Spiritfarer, Gris and "
    "Studio Ghibli night scenes, deep indigo, violet and blue-black palette with cold pale light, "
    "atmospheric perspective, volumetric mist, dreamlike, ominous, masterpiece, highly detailed, "
    "no text, no watermark, no people, no animals, no creatures"
)

FORMS = {
    # a corridor you are INSIDE — the locker-hall nightmare
    "maze": (
        "an endless surreal nightmare corridor of towering dark lockers and shifting walls receding into deep "
        "indigo gloom, a cold pale light glowing at the far vanishing point, a flooded reflective floor catching "
        "faint light, claustrophobic dream hallway, layered depth, open dark centre foreground, "
    ),
    "flood": (
        "a vast dark drowned hall slowly swallowed by a rising black tide, pale cold moonlight rippling on the "
        "water's surface, half-submerged doorways and arches, deep indigo and violet, ominous and dreamlike, "
        "open water centre foreground, "
    ),
    "spire": (
        "a colossal dark twisting spire rising into a starless indigo void, a thin crown of cold pale light at its "
        "distant peak, coiling mist around its base, vertiginous dream tower seen from below, open misty foreground, "
    ),
    "swarm": (
        "a deep indigo void filled with a seething swarm of countless small shadowy fragments and drifting cold "
        "embers, a dark restless cloud closing in, uneasy dream, faint pale light behind the swarm, open centre, "
    ),
    "maw": (
        "a vast dark maw opening in a starless indigo sky, concentric rings of cold pale light around a bottomless "
        "black void drawing everything inward, ominous cosmic dream, drifting embers, open dark centre foreground, "
    ),
    "veil": (
        "layered drifting veils of pale violet and indigo mist in a deep dream void, half-seen shapes dissolving in "
        "the fog, a faint cold glow beyond the shroud, quiet dread, soft volumetric haze, open centre, "
    ),
}

OUT = os.environ.get("ART_OUT", os.path.expanduser(os.path.join("~", "ProtegeArt", "out")))


def gen(form, seeds):
    prompt = FORMS[form] + STYLE
    for s in seeds:
        path = os.path.join(OUT, f"vesper_{form}", f"seed-{s}.png")
        secs = comfy.run(comfy.txt2img(prompt, seed=s, width=1344, height=768, steps=4), path)
        print(f"{path}  ({secs:.0f}s)", flush=True)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("which", choices=[*FORMS.keys(), "all"])
    a = ap.parse_args()
    forms = list(FORMS.keys()) if a.which == "all" else [a.which]
    base = 701
    for i, f in enumerate(forms):
        gen(f, [base + i * 3, base + i * 3 + 1])
