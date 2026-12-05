"""
Art direction for the "senior" (grades 9-12) age style: a moody, hand-painted indie game at night.
One shared style line keeps every painting consistent. Change STYLE and every asset follows.
"""

STYLE = (
    "hand-painted digital matte painting, gouache and oil brushwork, visible painterly brush strokes, "
    "soft edges, rich textured canvas, cinematic indie game concept art in the style of Spiritfarer and Studio Ghibli night scenes, "
    "deep teal, pine green and blue-black palette, atmospheric perspective, volumetric mist, "
    "masterpiece, highly detailed, no text, no watermark, no people, no animals"
)

VALLEY = (
    "a wide quiet valley at night seen from a low hillside, layered rolling hills fading into mist, "
    "a jagged mountain range silhouette on the horizon, dark pine trees scattered on the slopes, "
    "a clear sky full of faint stars, a soft grassy meadow in the foreground with tall wild grass, "
    "empty open space in the center foreground where a small creature could stand, "
)

VALLEY_DARK = VALLEY + "very dark moonless night, cold blue-green shadows, almost no light, " + STYLE

VALLEY_LIT = (
    VALLEY
    + "a single warm golden lantern glow coming from the center foreground, warm amber light spilling across the grass "
    "and catching the edges of the hills and pine trees, fireflies, glowing mist, the rest of the night still cool and dark, "
    + STYLE
)

# Repaints of the chosen valley (same composition, different light)
REPAINT_DARK = (
    VALLEY
    + "deep moonless night, the meadow and hills in cold blue-green shadow, no lantern, no warm light at all, "
    "only faint starlight, " + STYLE
)
REPAINT_FULL = (
    VALLEY
    + "the whole valley is gently lit by warm golden lantern light spreading from the center of the meadow, "
    "glowing amber grass, warm light on the edges of the hills and pine trees, golden mist, fireflies everywhere, "
    "a faint warm glow on the horizon, still night, " + STYLE
)

GLOAM_V2 = (
    "character concept art of a small round soft creature shaped like a plump egg, covered in fluffy deep plum-rose and raspberry fur, "
    "darker plum fur underneath, both short stubby arms resting down at its sides, two tiny feet, "
    "big glossy dark brown eyes, a calm unimpressed half-lidded expression, a tiny mouth, "
    "a curly green vine stalk with a spiral tip and one small leaf grows from the top of its head and curves over to hold a small round glowing paper lantern hanging above its head, "
    "the lantern casts warm golden light on the top of its fuzzy head, full body, centered, front view, symmetrical pose, "
    "hand-painted, gouache and oil brushwork, soft fur texture, Spiritfarer and Studio Ghibli style, "
    "isolated on a plain flat very dark green background, no text, no watermark"
)

GLOAM = (
    "character concept art of a small round adorable creature, like a soft felted plum-rose puffball with a slightly squashed egg shape, "
    "short stubby arms, tiny feet, big expressive glossy brown eyes with heavy eyelids and a smug expression, "
    "a curly green vine stalk with one small leaf growing from the top of its head, holding up a small glowing paper lantern with a dark metal cap, "
    "the lantern casts warm golden light on its fuzzy face, full body, centered, front three-quarter view, "
    "hand-painted, gouache brushwork, soft fur texture, Spiritfarer and Studio Ghibli style, "
    "isolated on a plain flat very dark green background, no text, no watermark"
)


# ---- Gloam 2.0 concept round (Phase 3) ----
# Same core in every concept: small, round, a little dramatic, a lantern hanging from a curly stalk on its head.
# Different materials and silhouettes, so the pick is a real choice. Front view, arms down, plain background:
# the chosen one gets cut into parts for the animation rig.
_CONCEPT_TAIL = (
    "a curly vine stalk with a spiral tip grows from the top of its head and curves over to hold a small round paper lantern, "
    "the lantern glows warm gold and lights the top of its head, full body, centered, front view, standing, both short arms down at its sides, "
    "two tiny feet, big expressive eyes, a dry unimpressed half-lidded expression, "
    "hand-painted character concept art, gouache and oil brushwork, soft painterly shading, indie game character design sheet, "
    "isolated on a plain flat very dark teal background, no text, no watermark"
)
CONCEPTS = {
    "c1_ink": "a small round creature with a smooth glossy blue-black ink-drop body like a polished river stone, a soft sheen highlight, big pale moon-white eyes, " + _CONCEPT_TAIL,
    "c2_felt": "a small round creature made of rust-orange felted wool with soft fuzzy fibres and faint stitched seams, a cream-coloured belly patch, " + _CONCEPT_TAIL,
    "c3_moth": "a small round fluffy creature with charcoal-grey and dusty lavender fur like a moth, two big feathery moth antennae ears, a fluffy cream collar ruff, " + _CONCEPT_TAIL,
    "c4_velvet": "a small round creature with short deep plum-rose velvet fur, darker plum underneath, two small rounded ear tufts, rosy cheeks, " + _CONCEPT_TAIL,
    "c5_owl": "a small round puffball creature with slate-blue and cream feathery down, two pointed ear tufts like a tiny owl, a pale face disc, " + _CONCEPT_TAIL,
    "c6_ember": "a small round creature with soft charcoal fur and a warm dark-red ember glow showing through the fur on its chest, two small horn-like nubs, " + _CONCEPT_TAIL,
}

# The checkpoint shrine: one per idea on the journey (a candle is drawn on top in code, and lit by teaching)
SHRINE = (
    "a single small old stone shrine, a short stack of three rounded mossy river stones with a flat stone slab on top, "
    "patches of moss and lichen, a few blades of grass at its base, standing alone, front view, centered, full object visible, "
    "night, cool blue-green moonlight, hand-painted, gouache and oil brushwork, soft painterly shading, indie game prop design, "
    "isolated on a plain flat very dark teal background, no text, no watermark, no candle, no fire"
)

# The secret-picture key students sign in with (components/join/KeyPictures.tsx). Each one has to be
# recognised in a split second by a 5-year-old, so: one object, a bold clear silhouette, its own colour.
# No gold or warm lantern glow anywhere (lantern gold only ever means understanding).
_KEY_TAIL = (
    "single object, centered, front view, full object visible, bold simple readable silhouette, "
    "hand-painted, gouache and oil brushwork, soft painterly shading, indie game item icon, "
    "isolated on a plain flat very dark teal background, no text, no watermark, no frame, no glow"
)
KEY_PICTURES = {
    "key_moon": "a pale silvery-blue crescent moon with soft painted craters, " + _KEY_TAIL,
    "key_fern": "a single curling green fern frond, bright fresh green leaves, " + _KEY_TAIL,
    "key_lantern": "a small old iron lantern with blue-green glass panes, unlit, dark metal, " + _KEY_TAIL,
    "key_owl": "a small round brown owl sitting, big round eyes, fluffy feathers, cute, " + _KEY_TAIL,
    "key_star": "a chunky five-pointed star made of pale pink crystal, " + _KEY_TAIL,
    "key_mushroom": "a single red mushroom with white spots, short white stem, " + _KEY_TAIL,
    "key_leaf": "a single bright orange-red maple leaf, autumn, " + _KEY_TAIL,
    "key_moth": "a fluffy pale lilac moth with wings spread open, feathery antennae, cute, " + _KEY_TAIL,
    "key_stone": "a small stack of three smooth grey river stones, " + _KEY_TAIL,
}

# ---- The younger Gloams (M5 concept round) ----
# The SAME creature as the high school Gloam (c2_felt: rust-orange felted wool, a cream belly patch, faint stitched
# seams, a paper lantern on a curly stalk), grown into each age's personality and world. Front view, arms down,
# plain background: the chosen one gets cut into parts for the rig, like art/gloam2_rig.py.
_YOUNG_CORE = (
    "a small round creature made of orange felted wool with soft fuzzy fibres and faint stitched seams, a cream-coloured belly patch, "
    "a curly green vine stalk with a spiral tip grows from the top of its head and curves over to hold a small round paper lantern, "
    "full body, centered, front view, standing, both short arms down at its sides, two tiny feet, "
)
YOUNG_GLOAMS = {
    # K-2: rounder, brighter, bouncy, huge sparkly eyes, a big happy smile
    "gloam_little": "an extra round chubby " + _YOUNG_CORE.replace("a small round creature", "small creature")
    + "bright tangerine orange, huge sparkly round eyes with big white highlights, rosy pink cheeks, a big happy open smile, "
    "cheerful children's picture book illustration, soft watercolour and gouache, bright warm sunny daylight colours, "
    "isolated on a plain flat soft pale sky-blue background, no text, no watermark",
    # 3-5: playful, a bit silly, curious
    "gloam_junior": _YOUNG_CORE
    + "big curious round eyes, one eyebrow raised, a lopsided cheeky grin showing one tooth, a little tuft of fuzz on top of its head, "
    "storybook illustration, gouache and coloured pencil texture, warm golden dusk light, "
    "isolated on a plain flat soft dusky lavender background, no text, no watermark",
    # 6-8: goofy, dramatic, theatrical
    "gloam_middle": _YOUNG_CORE
    + "a short tattered teal scarf wrapped around its neck with the ends blowing sideways in the wind, big expressive eyes, "
    "huge dramatic bushy eyebrows, a theatrical wide-eyed gasp expression with a small open mouth, "
    "stylised indie animation character design, bold shapes, gouache texture, dramatic twilight rim light, "
    "isolated on a plain flat deep twilight blue background, no text, no watermark",
}


# ---- The rivals (Phase 5): the recurring character who is always confidently wrong ----
# One per age, painted like the Gloams (front three-quarter view, full body, plain background) so the chosen one
# can be cut out and animated in code. Smug, never mean: they pick on Gloam, never on students.
RIVALS = {
    # 9-12: Corvin, a deadpan crow in a turtleneck with a rust scarf (#b4472e), sure of everything, wrong about it
    "rival_senior": "character concept art of a small plump crow with glossy blue-black feathers, wearing a charcoal grey knitted turtleneck sweater "
    "and a short rust-red knitted scarf, half-lidded unimpressed eyes, beak slightly raised in a smug know-it-all pose, one wing lifted as if making a point, "
    "standing upright on two thin legs, full body, centered, front three-quarter view, "
    "hand-painted, gouache and oil brushwork, soft feather texture, Spiritfarer and Hollow Knight style, moody moonlight rim light, "
    "isolated on a plain flat very dark green background, no text, no watermark",
    # 6-8: Count Contrary, a theatrical magpie with a tiny cape
    "rival_middle": "character concept art of a small round magpie with black and white feathers and a shimmering teal tail, wearing a tiny dramatic purple velvet cape "
    "and a gold monocle, one wing raised dramatically, chest puffed out, an over-the-top proud expression, standing upright, full body, centered, front three-quarter view, "
    "stylised indie animation character design, bold shapes, gouache texture, dramatic twilight rim light, "
    "isolated on a plain flat deep twilight blue background, no text, no watermark",
    # 3-5: Know-It-Owl, a round little owl with huge glasses and a book
    "rival_junior": "character concept art of a small round fluffy brown owl with enormous round glasses, holding a tiny book upside down under one wing, "
    "a confident cheeky know-it-all smile, big round eyes behind the glasses, standing upright, full body, centered, front view, "
    "storybook illustration, gouache and coloured pencil texture, warm golden dusk light, "
    "isolated on a plain flat soft dusky lavender background, no text, no watermark",
    # K-2: Fib, a silly fluffy goose with a lopsided paper hat
    "rival_little": "character concept art of a small round fluffy white goose with an orange beak, wearing a lopsided folded paper hat, "
    "a silly proud honking expression with its beak open, chest puffed out, standing on orange feet, full body, centered, front view, "
    "cheerful children's picture book illustration, soft watercolour and gouache, bright warm sunny daylight colours, "
    "isolated on a plain flat soft pale sky-blue background, no text, no watermark",
}


# ---- Gloam's stash (Phase 5): props students buy with fireflies to put around Gloam's home ----
# Painted like the worlds; one night set (high school valley) and one daylight set (the younger worlds).
_NIGHT = ", a single small object on its own, full view, centered, hand-painted, gouache and oil brushwork, Spiritfarer and Hollow Knight style, moody blue moonlight, isolated on a plain flat very dark green background, no text, no watermark"
_DAY = ", a single small object on its own, full view, centered, cheerful children's storybook illustration, soft watercolour and gouache, bright warm daylight colours, isolated on a plain flat soft pale sky-blue background, no text, no watermark"
_PROPS = {
    "books": "a small wobbly stack of old hardcover books with a bookmark ribbon",
    "stool": "a chunky red-capped mushroom with white spots, the size of a little stool",
    "telescope": "a small dark wood and black iron telescope on a three-legged wooden tripod, pointing up at the sky",
    "tent": "a small triangular canvas camping tent with a patched flap, pegged into grass",
    "kite": "a diamond-shaped patchwork kite with a long ribbon tail, stuck upright in the grass on a stick",
}
STASH = {**{f"stash_night_{k}": v + _NIGHT for k, v in _PROPS.items()}, **{f"stash_day_{k}": v + _DAY for k, v in _PROPS.items()}}


# ---- Moths (the collectible menagerie) ----
# Genuinely realistic: a specimen photographed from directly above, wings spread flat and symmetric, on a plain
# background so art/cutout.py (rembg) lifts it clean. Each species is a distinct real-moth archetype so the
# silhouettes differ; the game recolours each catch into its own morph in code, so the base stays natural.
_MOTH_TAIL = (
    ", a single real moth seen from directly straight above, both wings fully spread open and flat and symmetric, "
    "detailed realistic wing scales and markings, delicate feathery antennae, full moth centered and fully visible, "
    "soft even diffuse studio light, extreme macro naturalist photograph, lepidoptery specimen, sharp focus, "
    "isolated on a plain flat matte charcoal-grey background, no pin, no frame, no border, no shadow, no text, no watermark"
)
# ---- World props (W4): painted objects placed in the walkable valley, cut out like the shrine ----
_WORLD = (
    ", a single object on its own, full view, centered, hand-painted gouache and oil brushwork, "
    "Spiritfarer and Hollow Knight indie game prop art, moody blue-green moonlight with a warm accent, "
    "isolated on a plain flat very dark teal background, no text, no watermark, no ground shadow"
)
WORLD_PROPS = {
    # loot you earn by teaching
    "prop_chest": "a small wooden treasure chest with dark iron bands, the lid cracked open with a soft warm golden glow and a few light motes rising out of it" + _WORLD,
    # a region you can enter (a lesson)
    "prop_cave": "a dark cave mouth set into a mossy grey rock outcrop, deep shadow inside, a couple of ferns at the entrance" + _WORLD,
    "prop_door": "an old weathered wooden door with iron hinges set into a small arched grey stone frame in a grassy bank" + _WORLD,
    # an enemy = a wrong belief you beat by explaining (kept gentle for kids)
    "prop_foe": "a small hunched creature made of dark smoky shadow with two faint pale-blue glowing eyes and wispy trailing edges, eerie but cute and not scary, for a children's game" + _WORLD,
    # scenery to walk among
    "prop_tree": "a single tall dark pine tree with a slightly twisted trunk and layered boughs" + _WORLD,
    "prop_bush": "a small rounded shrub with dark green leaves and a few tiny glowing berries" + _WORLD,
}

# A TOP-DOWN map to roam (W3/W4): painted from straight above, to walk any direction across. Full-bleed (NO cutout).
WORLD_MAP = {
    "overmap": (
        "a top-down overhead view of a large night wilderness for a cozy RPG world map, seen from directly above, "
        "a winding pale grey cobblestone stone path of grouted flagstones snaking all the way across the scene, "
        "on the left an open moonlit grassy meadow with wildflowers and a glassy pond, "
        "on the right a dense dark pine forest with a small clearing and a winding stream, "
        "scattered mossy boulders, log bridges, tufts of grass, gentle rolling terrain, hand-painted gouache and oil brushwork, "
        "Stardew Valley and Spiritfarer indie game map art, moody deep blue-green moonlight with warm firefly glow, "
        "seamless rich detail across the whole frame, no text, no watermark, no characters, no UI"
    ),
}
MOTHS = {
    "moth_dusklet": "a small common brown moth with mottled tan and umber wings" + _MOTH_TAIL,
    "moth_ashling": "a pale ash-grey geometer moth with delicate speckled grey and white thin wings" + _MOTH_TAIL,
    "moth_grevel": "a mottled bark-coloured moth with brown and grey woodgrain camouflage wings" + _MOTH_TAIL,
    "moth_palewing": "a delicate pale cream moth with faint soft translucent wings" + _MOTH_TAIL,
    "moth_emberlet": "a tiger moth with warm burnt-orange and black banded hindwings and cream patterned forewings" + _MOTH_TAIL,
    "moth_doubter": "an emperor moth with a large round eyespot on each wing, soft grey ochre and rose" + _MOTH_TAIL,
    "moth_quickling": "a streamlined hawk-moth with narrow swept-back olive-green and dusty-pink wings" + _MOTH_TAIL,
    "moth_latecomer": "a large atlas moth with deep maroon wings, cream triangular windows and curved hooked wingtips" + _MOTH_TAIL,
    "moth_defector": "a sombre dark charcoal moth with a pale white furred collar and smoky wings" + _MOTH_TAIL,
    "moth_spotless": "a luna moth with elegant pale sea-green wings, long trailing tails and faint eyespots" + _MOTH_TAIL,
    "moth_duskwing": "a large dramatic underwing moth with deep brown marbled forewings and a broad wingspan" + _MOTH_TAIL,
    "moth_nightjar": "a broad cryptic moth with intricate lichen-and-bark camouflage patterning across wide wings" + _MOTH_TAIL,
    "moth_unproven": "a ghostly translucent white moth, ethereal and faint, pale and almost see-through wings" + _MOTH_TAIL,
}

# THE CODEX: full-page plates of an ancient living book you rewrite by teaching. Full-bleed (NO cutout).
_CODEX = (
    ", a full-page illustration from an ancient illuminated magical tome, hand-painted oil and gouache storybook plate, "
    "Studio Ghibli meets medieval illuminated manuscript, warm lantern glow, deep teal pine-green and antique gold palette, "
    "ornate painterly, cinematic, atmospheric, highly detailed, no text, no words, no letters, no labels, no diagram, no watermark"
)
CODEX = {
    # the true page (what a cured concept resolves into) and the lie page (the corrupted start) for "seasons"
    "codex_seasons_true": (
        "planet Earth gently tilted on its axis floating in deep starry space, soft golden sunlight falling at a slant across "
        "one hemisphere, serene and wondrous, the quiet turning of the seasons" + _CODEX
    ),
    "codex_seasons_lie": (
        "a tiny Earth pulled dangerously close to an enormous swollen blazing sun, scorching red light, ominous black ink "
        "corruption and cracks creeping across the scene, a wrong and unsettling vision that feels false" + _CODEX
    ),
    "codex_parchment": (
        "a full frame of aged parchment vellum page, old handmade paper with subtle stains, fibers and worn darkened edges, "
        "warm candlelight across it, completely blank, high detail, no text, no words, no illustration"
    ),
    "codex_cover": (
        "an ancient leather-bound magical tome lying closed in deep darkness, ornate embossed gold filigree and a single "
        "glowing lantern emblem on the cover, dramatic warm lantern light, mysterious and sacred" + _CODEX
    ),
}

# THE HAVEN: painted cut-out building pieces you place to grow your sanctuary of light. Transparent cutout.
HAVEN = {
    "haven_lantern": (
        "a single tall ornate wrought-iron lantern on a slender wooden post, a warm glowing candle flame inside, "
        "standing alone, hand-painted gouache and oil, Spiritfarer and Studio Ghibli style, cozy warm light in a moody "
        "night, isolated on a plain flat dark teal background, no ground, no scene, no text, no watermark"
    ),
    "haven_garden": (
        "a small lush cluster of glowing bioluminescent night flowers and ferns in a mossy bed, soft warm golden-green "
        "glow, a few fireflies gathering above it, hand-painted gouache and oil, Spiritfarer and Studio Ghibli style, "
        "cozy magical night, isolated on a plain flat dark teal background, no scene, no text, no watermark"
    ),
    "haven_grove": (
        "a small mysterious grove of deep blue-green night ferns and tall violet shadow-flowers, bright pale glowing "
        "moths fluttering around it, strong cool bioluminescent blue and violet glow, luminous, hand-painted gouache and "
        "oil, Spiritfarer and Studio Ghibli style, isolated on a plain flat pale grey studio background, no scene, no text"
    ),
}

# THE MIND: the premium painted backdrop you see when you go inside Gloam's head (the belief-constellation floats on it).
MIND = {
    "nebula": (
        "a deep ethereal cosmic nebula seen from inside a living mind, soft volumetric clouds of deep teal, indigo and "
        "warm antique gold, scattered faint glowing stars, dark dreamlike and vast, the quiet inner space of thought, "
        "hand-painted gouache and oil brushwork, Studio Ghibli meets deep space, atmospheric, highly detailed, "
        "no text, no watermark, no characters, no UI"
    ),
}

# ---- ARCADE: painted assets for the pure-fun arcade games (the player Gloam + shadow enemies) ----
# Shadow creatures sit on a PALE background so art/cutout.py (rembg) lifts the dark silhouette clean.
_SHADOW = (
    ", a single creature on its own, full body, centered, hand-painted gouache and oil brushwork, "
    "cinematic indie game concept art in the style of Hollow Knight and Spiritfarer, menacing but not gory, "
    "cold pale blue-violet moonlit rim light tracing its edges, deep black shadow body, wisps of dark smoke, "
    "isolated on a plain flat pale warm grey background, no text, no watermark, no ground shadow, no scene"
)

ARCADE = {
    "castle_hub": (
        "a vast dark gothic stone castle hall at night seen from the side, a long flat stone walkway running left to right "
        "across the foreground, tall pointed archways and pillars receding into shadow, tall arched windows with cold "
        "moonlight and a deep blue night sky beyond, warm flickering torches mounted on the walls casting pools of amber "
        "light, wisps of fog drifting low across the stone floor, scattered glowing embers in the air, grand and mysterious "
        "yet cozy, a place of quiet magic at night, hand-painted digital matte painting, gouache and oil brushwork, "
        "cinematic indie game concept art in the style of Spiritfarer and Hollow Knight, deep teal and blue-black palette "
        "with warm torch-gold accents, atmospheric perspective, volumetric mist, highly detailed, no text, no watermark, "
        "no people, no characters"
    ),
    "iso_grand": (
        "a grand isometric top-down three-quarter view of a vast dark castle courtyard at night, a large open "
        "flagstone plaza framed by towering gothic walls and pointed archways receding into deep shadow, a wide stone "
        "staircase and raised terraces giving real depth, tall arched windows glowing with cool moonlight, ornate "
        "pillars, many warm flickering torches casting pools of amber light on the stone, low drifting fog, scattered "
        "glowing fireflies, patches of moss and cracks in the flagstones, grand and mysterious yet cozy, FLAT STYLIZED "
        "HAND-PAINTED GAME ART, bold gouache painterly brush strokes, cel-shaded storybook illustration in the style of "
        "Spiritfarer and Gris and Hollow Knight, deep teal and blue-black palette with warm torch-gold accents, "
        "atmospheric perspective, NOT photorealistic, NOT a 3d render, no characters, no text, no watermark"
    ),
    "iso_grounds": (
        "isometric game art, a top-down three-quarter angled view looking down into a dark stone castle courtyard at "
        "night, weathered flagstone ground with moss in the cracks, low broken walls and pointed arches framing the "
        "edges, a few warm glowing wall torches, soft patches of drifting fog pooling on the stone, scattered glowing "
        "fireflies, a calm mysterious cozy nocturnal mood, FLAT STYLIZED HAND-PAINTED GAME ART, bold gouache painterly "
        "brush strokes, cel-shaded storybook illustration in the style of Spiritfarer and Gris and Hollow Knight, deep "
        "teal and blue-black palette with warm torch-gold accents, NOT photorealistic, NOT a 3d render, NOT realistic, "
        "no characters, no text, no watermark"
    ),
    "gloam_top": (
        "a cute game character sprite seen from a HIGH TOP-DOWN three-quarter angle looking down at it, a small round "
        "plump felt creature shaped like a ball, covered in soft rust-orange and warm amber fur, a big round cream-white "
        "belly and a cream face with tiny stitch marks like a handmade felt toy, two small dark eyes, a tiny curly green "
        "vine stalk with a small round glowing paper lantern on its end rising from the top of its head, two little feet "
        "peeking out at the bottom, cozy and cute, FLAT STYLIZED HAND-PAINTED GAME ART, gouache painterly brush strokes, "
        "Spiritfarer and Studio Ghibli style, NOT photorealistic, NOT a 3d render, isolated on a plain flat very dark "
        "teal background, no text, no watermark"
    ),
    "path_stone": (
        "a seamless horizontal strip of a top-down worn flagstone footpath, smooth walked-in COOL TEAL and BLUE-GREY "
        "paving stones of varied sizes fitted snugly together with dark mossy grout between them, a trodden old path in "
        "a moonlit castle courtyard, the paving stones fill the entire frame edge to edge top and bottom, FLAT STYLIZED "
        "HAND-PAINTED GAME ART, bold gouache painterly brush strokes, Spiritfarer and Hollow Knight night style, cool "
        "desaturated teal and slate blue-grey stone, soft cool moonlight, only the faintest warm torch tint, NOT "
        "photorealistic, NOT a 3d render, tileable repeating left to right, no gaps, no grass, no text, no watermark"
    ),
    "shrine_node": (
        "an isometric game prop seen from a top-down three-quarter angle, a small ancient carved stone shrine pedestal "
        "with a dark unlit round lantern-orb resting on top, weathered mossy stone, a quiet hint of sleeping magic, FLAT "
        "STYLIZED HAND-PAINTED GAME ART, bold gouache painterly brush strokes, Spiritfarer and Hollow Knight style, deep "
        "teal stone, NOT photorealistic, NOT a 3d render, isolated on a plain flat pale grey background, no text, no "
        "watermark, no ground shadow"
    ),
    "arcade_gloam": (
        "character concept art of a small round plump creature covered in fluffy deep plum-rose and raspberry fur, "
        "darker plum underneath, two short stubby arms, two tiny feet, big glossy dark eyes bright and alert looking ahead, "
        "a determined brave little expression, a curly green vine stalk with a spiral tip grows from the top of its head and "
        "curves over to hold a small round paper lantern glowing bright warm gold, the lantern lights its face, "
        "full body, centered, front three-quarter view, a plucky little adventurer ready for a quest, "
        "hand-painted gouache and oil brushwork, soft fur texture, Spiritfarer and Studio Ghibli style, "
        "isolated on a plain flat very dark green background, no text, no watermark"
    ),
    "shadow_wisp": (
        "a small fast wraith made of torn dark smoke, a wispy tadpole-shaped shadow sprite with a trailing smoky tail, "
        "two tiny cold glowing pale-blue eyes, no mouth, quick and darting, creepy but a little cute" + _SHADOW
    ),
    "shadow_lurker": (
        "a big heavy lumbering shadow beast, a hunched round mass of deep black shadow and tar, thick dark smoke curling off its back, "
        "two glowing cold violet eyes low on its face, slow, heavy and menacing" + _SHADOW
    ),
    "shadow_maw": (
        "a towering shadow horror boss, a looming vertical column of living darkness, a great dark toothless maw opening in its body, "
        "many small cold glowing pale-blue eyes clustered in the shadow around the maw, tendrils of night, cosmic dread, "
        "a Hollow Knight style boss monster" + _SHADOW
    ),
}
