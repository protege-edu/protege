/**
 * The doubts of the valley — each a distinct misconception you out-teach in the Spar. The Spar reads everything it
 * needs from one of these: the enemy's loud wrong claim, the pool of TRUE idea-motes and tempting LIE-motes, the
 * lies he hurls, his taunts, and (for the finisher) the correct idea + misconception the real AI judges against.
 * Add a concept here + a matching foe in the Overworld, and the world has a new encounter — no blueprint needed.
 */

export type DuelConcept = {
  id: string; // matches the foe id in the Overworld
  title: string; // the encounter's name
  declare: string; // the loud wrong belief (shown on the world card AND as the enemy's opening line)
  truth: string; // the correct idea — for the AI judge
  misconception: string; // the common wrong idea — for the AI judge
  ask: string; // what Gloam asks at the finisher
  prompt: string; // the finisher input placeholder
  trueIdeas: string[]; // motes that charge the lantern
  lieIdeas: string[]; // tempting motes that crack it
  shots: string[]; // the lies he hurls
  taunts: string[]; // when you grab one of his lies
  winEnemy: string; // the enemy's defeated line
  winGloam: string; // Gloam's victory line
  hard?: boolean; // a boss: faster shots, a higher lantern to fill
  needs?: string[]; // foe ids that must be banished first (a boss gate)
};

const GOOD = ["yes — THAT.", "ohh, right.", "more… more.", "it's brightening!", "that's real, keep going.", "I can feel it clicking."];
export const GLOAM_GOOD = GOOD;

export const CONCEPTS: Record<string, DuelConcept> = {
  foe1: {
    id: "foe1",
    title: "The Campfire Lie",
    declare: "It gets warmer in summer because the Sun is CLOSER. Everyone knows that.",
    truth: "Seasons come from Earth's axial tilt of about 23.5°: when your hemisphere leans toward the Sun, sunlight strikes more directly and the days are longer, so the ground heats more. Distance barely changes and is not the cause.",
    misconception: "Summer happens because the Earth gets closer to the Sun.",
    ask: "why is it really summer?",
    prompt: "Say why it's really summer…",
    trueIdeas: ["the axis is tilted", "we lean toward the Sun", "light hits more directly", "the tilt is ~23.5°", "longer days in summer", "direct light = more heat", "our half tips sunward", "steeper noon sun"],
    lieIdeas: ["closer to the Sun", "a big stretched orbit", "the Sun burns hotter", "we speed up in July", "summer = closest point", "the Sun swells up"],
    shots: ["CLOSER!", "the CAMPFIRE!", "it's DISTANCE!", "HOTTER sun!", "we SPEED UP!"],
    taunts: ["Yes — the campfire!", "Closer is hotter. Obvious.", "Feed me that one again.", "The orbit stretches, I'm certain."],
    winEnemy: "…the tilt. It was the tilt the whole time. I taught it wrong for YEARS.",
    winGloam: "WE WON. the campfire's ash. you out-taught the doubt.",
  },
  foe2: {
    id: "foe2",
    title: "The Tired Clouds",
    declare: "Rain falls because the clouds get TIRED and heavy and just give up holding the water.",
    truth: "Rain falls because water vapor high up cools and condenses into tiny droplets; the droplets collide and merge until they are heavy enough that gravity pulls them down. Clouds don't get 'tired'.",
    misconception: "Clouds get tired and let the water go.",
    ask: "why does rain really fall?",
    prompt: "Say why rain really falls…",
    trueIdeas: ["vapor cools up high", "droplets condense", "tiny drops merge", "they grow heavy", "gravity pulls them down", "cold air holds less water", "too heavy to float"],
    lieIdeas: ["the clouds get tired", "clouds give up", "the sky runs out of room", "clouds get bored", "it's squeezed out", "the cloud lets go"],
    shots: ["TIRED clouds!", "they GIVE UP!", "out of ROOM!", "clouds get BORED!", "it LETS GO!"],
    taunts: ["See? Tired clouds.", "They just give up, obviously.", "Feed me that one.", "The sky fills up, I'm sure."],
    winEnemy: "…they cool and condense, then fall. The clouds were never tired.",
    winGloam: "YES. it's condensation — the drops get heavy and fall. clouds don't quit.",
  },
  foe3: {
    id: "foe3",
    title: "The Heavier Lie",
    declare: "A heavy bowling ball falls FASTER than a light marble. Heavier means faster. Obviously.",
    truth: "Ignoring air resistance, all objects fall at the same rate because gravity gives every object the same acceleration (about 9.8 m/s²): a heavier object is pulled harder but also needs more force to speed up, and it cancels out. Air resistance is the only thing that makes light, fluffy things fall slower.",
    misconception: "Heavier objects fall faster than lighter ones.",
    ask: "why do they fall at the same rate?",
    prompt: "Say why they fall the same…",
    trueIdeas: ["same acceleration", "gravity speeds all equally", "9.8 every second", "air is the only difference", "heavier needs more push too", "in a vacuum they tie", "a feather only lags from air"],
    lieIdeas: ["heavier falls faster", "more weight = more speed", "light things float longer", "mass makes it drop quicker", "the ball beats it", "gravity likes heavy things"],
    shots: ["HEAVIER wins!", "more WEIGHT!", "mass = SPEED!", "the BALL beats it!", "light things LAG!"],
    taunts: ["The ball wins. Obvious.", "Heavier is faster.", "Feed me that again.", "Weight is speed, surely."],
    winEnemy: "…the same acceleration. Air was the only difference. I was so sure.",
    winGloam: "OHH. they fall the SAME — gravity doesn't play favourites.",
  },
  "foe-boss": {
    id: "foe-boss",
    title: "The Professor, Unmasked",
    declare: "Fine. I taught Gloam ALL of it — tilt, rain, falling. I'll mix every lie I know. You'll crumble.",
    truth: "Seasons come from Earth's tilt (direct light, longer days — not distance). This is the lie I built my whole reputation on.",
    misconception: "Summer happens because the Earth gets closer to the Sun.",
    ask: "finish it — why is it really summer?",
    prompt: "End him — say why it's really summer…",
    trueIdeas: ["the axis is tilted", "light hits more directly", "droplets condense and fall", "same acceleration for all", "longer days in summer", "gravity pulls equally", "cold air holds less water", "our half tips sunward"],
    lieIdeas: ["closer to the Sun", "the clouds get tired", "heavier falls faster", "a stretched orbit", "the Sun burns hotter", "light things float longer"],
    shots: ["CLOSER!", "TIRED clouds!", "HEAVIER wins!", "it's DISTANCE!", "they GIVE UP!"],
    taunts: ["One of my lies will stick!", "You can't know them ALL.", "Feed me any of them.", "I built a career on this."],
    winEnemy: "…every one of them, undone. I taught lies because no one ever made me prove them. You did. …thank you.",
    winGloam: "WE BEAT HIM. all of it, every lie, out-taught. the valley is OURS.",
    hard: true,
    needs: ["foe1", "foe2", "foe3"],
  },
};

export const conceptFor = (foeId: string): DuelConcept => CONCEPTS[foeId] ?? CONCEPTS.foe1;
