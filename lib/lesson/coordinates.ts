import type { LessonBlueprint } from "./types";

/**
 * Built-in CODING lesson (coding-centre — see CLAUDE.md "CODING-CENTRE PROTÉGÉ"). Orange belt, block coding.
 * A kid who just learned COORDINATES & MOVEMENT teaches Gloam. Gloam drags sprites around by hand and has never
 * understood that the screen is a grid of numbers. Senior age style (dry, lowercase).
 */
export const coordinates: LessonBlueprint = {
  id: "coordinates",
  ageStyle: "senior",
  grade: 8,
  topic: "coordinates and movement",
  topicWords: ["position", "coordinate", "x", "y", "move", "across", "up", "down", "grid", "screen", "sprite", "location", "set", "change", "velocity", "block"],
  title: "Where things are on screen",
  subject: "Coding — coordinates and movement",
  opener:
    "so to move my sprite i just... drag it with the mouse while the game's running. every frame. with my hand. it's a lot of dragging. my wrist hurts and the sprite still ends up in the wrong spot. ...the screen has, like, numbers on it, doesn't it.",
  concepts: [
    {
      id: "xy",
      name: "A position is an x and a y",
      truth:
        "Every spot on the screen has two numbers: x is how far across (left to right) and y is how far up or down. A sprite's position is just its x and y — a pair of numbers.",
      misconception: "A sprite is 'somewhere' on screen, but there's no number that says exactly where.",
      misconceptions: [
        { id: "no-numbers", label: "no numbers for position", belief: "a sprite's spot is just 'over there', not a number" },
        { id: "one-number", label: "position is one number", belief: "where something is is a single number, not a pair" },
      ],
      beliefs: [
        "the sprite is just... there. in the top bit. near the left-ish. that's where it is.",
        "there are numbers for the screen? like a grid? x and y?",
        "so x is how far across and y is how far up or down, and together they're the exact spot?",
        "a position is an x and a y — two numbers that pin down the exact spot. the screen was a grid the whole time and i was out here pointing at it going 'there, roughly'.",
      ],
      questions: [
        "if i asked you EXACTLY where your sprite is, what would you tell me — 'near the top' or something more precise?",
        "how many numbers does it take to say exactly where a sprite is?",
        "what does the x number mean, versus the y number?",
      ],
      scaffold: "tiny one: to say exactly where a sprite is, you need how many numbers — one, or two?",
      spar: "i keep saying my sprite is 'top-left-ish'. explain what two numbers would pin its spot down exactly.",
      chapter: { title: "There, Roughly", tease: "gloam points vaguely at the screen and says 'there'. the computer needs a lot more than that." },
      giveaways: ["x and y", "two numbers", "coordinates", "across and up", "a pair of numbers", "x is across"],
      evidence: ["x", "y", "position", "coordinate", "across", "up", "down", "grid", "two", "pair", "exact"],
      recap:
        "Every spot on the screen has two numbers: x is how far across (left to right) and y is how far up or down. A sprite's position is just its x and y — a pair of numbers.",
      notebook: {
        right: ["a position is two numbers: x across and y up/down.", "a sprite's spot is just its x and its y."],
        wrong: "a sprite is 'somewhere' on screen, with no exact number for where.",
      },
      whatIf: {
        scenario: "what if you want to drop a coin at the exact middle of the screen?",
        truth: "Set its position to the x and y of the center — a specific pair of numbers, not 'the middle-ish'.",
        misconception: "You can only roughly place it near the middle; there's no number for the exact center.",
      },
    },
    {
      id: "move",
      name: "Move by changing the numbers",
      truth:
        "To move a sprite you change its x or y. 'set x to 50' teleports it there; 'change x by 5' nudges it right. Moving is just making those position numbers bigger or smaller.",
      misconception: "To move a sprite you have to drag it or redraw it; the numbers don't make it move.",
      misconceptions: [
        { id: "drag-to-move", label: "you drag it to move it", belief: "moving a sprite means dragging it, not changing numbers" },
        { id: "set-vs-change", label: "set and change are the same", belief: "'set x' and 'change x by' do the same thing" },
      ],
      beliefs: [
        "to move it i drag it. with the mouse. changing a number wouldn't move anything... would it?",
        "if i change the x number, the sprite actually slides over?",
        "so 'change x by 5' nudges it right, and 'set x to 50' jumps it straight there?",
        "moving is just changing x or y — 'change x by 5' to nudge, 'set x to 50' to teleport. i can put down the mouse. my wrist is finally free.",
      ],
      questions: [
        "how would you make your sprite slide to the right without touching the mouse?",
        "if you make the x number bigger, which way does the sprite go?",
        "what's the difference between 'set x to 50' and 'change x by 5'?",
      ],
      scaffold: "small one: which one NUDGES the sprite along — 'set x to', or 'change x by'?",
      spar: "i want my sprite to drift right a little each moment. i used 'set x to 50'. explain why 'change x by' is what i actually needed.",
      chapter: { title: "Put The Mouse Down", tease: "gloam has been physically dragging its sprite around the screen. it has just learned numbers can do that." },
      giveaways: ["change x", "set x", "change the number", "add to x", "move it by changing", "bigger number moves"],
      evidence: ["change", "set", "x", "y", "move", "nudge", "add", "position", "bigger", "smaller", "teleport"],
      recap:
        "To move a sprite you change its x or y. 'set x to 50' teleports it there; 'change x by 5' nudges it right. Moving is just making those position numbers bigger or smaller.",
      notebook: {
        right: ["'change x by 5' nudges the sprite; 'set x to 50' teleports it.", "moving is just changing the position numbers."],
        wrong: "to move a sprite you have to drag it by hand; numbers don't move it.",
      },
      whatIf: {
        scenario: "what if the player should jump straight up when they press the button?",
        truth: "Change the y so the sprite goes up — nudging y moves it vertically. You never touch the mouse; the number does the moving.",
        misconception: "Drag the sprite upward each time the button is pressed.",
      },
    },
    {
      id: "velocity",
      name: "Keep moving with velocity",
      truth:
        "Instead of nudging x a bit every frame yourself, you can set a sprite's VELOCITY — its speed in x and y — and the engine keeps moving it for you until you change it.",
      misconception: "The only way to keep a sprite moving is to keep nudging its position yourself, over and over.",
      misconceptions: [
        { id: "keep-nudging", label: "nudge every frame yourself", belief: "to keep moving you must keep changing x by hand, forever" },
        { id: "velocity-teleports", label: "velocity is a teleport", belief: "setting velocity just jumps the sprite once, like 'set x'" },
      ],
      beliefs: [
        "so to keep it moving i put 'change x by 5' in a forever loop and run it myself every frame?",
        "there's a 'velocity' thing? i set a speed and it just... keeps going?",
        "so 'set velocity x to 30' and the engine moves it for me until i stop it?",
        "velocity is a speed in x and y, and the engine keeps moving the sprite on its own. i set it once instead of nudging x every single frame like a maniac. huge.",
      ],
      questions: [
        "how would you make a bullet fly across the whole screen without a loop that nudges it every frame?",
        "is there a way to give a sprite a speed and let the engine keep moving it?",
        "once you set a velocity, do you still have to change x yourself each frame?",
      ],
      scaffold: "quick one: after you set a sprite's velocity, who keeps it moving — you, every frame, or the engine?",
      spar: "my bullet only moves when my forever loop nudges it. explain how velocity would move it without me babysitting x.",
      chapter: { title: "Let It Fly", tease: "gloam nudges its bullet forward one pixel at a time, by hand, forever. there is a word for what it's missing: velocity." },
      giveaways: ["velocity", "set a speed", "keeps moving", "engine moves it", "speed in x", "moves on its own"],
      evidence: ["velocity", "speed", "keep", "engine", "moves it", "on its own", "set velocity", "continuous", "x", "y"],
      recap:
        "Instead of nudging x a bit every frame yourself, you can set a sprite's velocity — its speed in x and y — and the engine keeps moving it for you until you change it.",
      notebook: {
        right: ["velocity is a sprite's speed in x and y.", "set it once and the engine keeps moving the sprite for you."],
        wrong: "the only way to keep a sprite moving is to keep nudging its position yourself.",
      },
      whatIf: {
        scenario: "what if an enemy should slowly drift down the screen the whole level?",
        truth: "Give it a small downward velocity (speed in y) once — the engine keeps it drifting the whole time, no per-frame nudging.",
        misconception: "Put 'change y by 1' in a forever loop and run it yourself every frame.",
      },
    },
  ],
  sequence: {
    conceptId: "move",
    cards: ["your sprite has a position: an x and a y", "you want it to slide right", "you use 'change x by 5' to nudge it", "or set a velocity so it keeps going", "the sprite moves — no mouse, no dragging"],
    why: "A position is an x and a y, moving means changing those numbers, and velocity lets the engine keep moving it — so the sprite goes exactly where you say instead of being dragged by hand.",
  },
  storyBeats: [
    "the valley is dark. a sprite sits where a tired hand last dropped it.",
    "a little light. a number changed, and the sprite actually moved.",
    "the hills are catching the light. sprites are sliding to exact spots.",
    "the whole valley is waking up, everything gliding on its own.",
    "every candle is lit. the screen is a grid of numbers, and gloam reads it.",
  ],
  finale:
    "ok. i get coordinates. position is x and y, moving is changing those numbers, and velocity keeps it going. the screen was a grid all along. i've put the mouse down forever. you're a good teacher. my wrist thanks you.",
};
