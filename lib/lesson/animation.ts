import type { LessonBlueprint } from "./types";

/**
 * Built-in CODING lesson (coding-centre — see CLAUDE.md "CODING-CENTRE PROTÉGÉ"). Orange belt, block coding.
 * A kid who just learned SPRITE ANIMATION (frames shown in sequence) teaches Gloam. Gloam drew one picture and is
 * baffled why its character doesn't look like it's walking. Senior age style (dry, lowercase).
 */
export const animation: LessonBlueprint = {
  id: "animation",
  ageStyle: "senior",
  grade: 8,
  topic: "animation",
  topicWords: ["animation", "frame", "picture", "image", "sprite", "walk", "flip", "swap", "costume", "sequence", "loop", "speed", "fast", "still", "block"],
  title: "Making a sprite look alive",
  subject: "Coding — animation and frames",
  opener:
    "so i drew my hero. one really good picture. and when it 'walks' it just... slides across the floor like a sticker. perfectly still. majestically frozen. i drew it SO well, why does it look dead. ...oh no, is one picture not enough.",
  concepts: [
    {
      id: "frames",
      name: "Animation is a sequence of pictures",
      truth:
        "An animation is several pictures (frames) shown one after another, fast. Each frame is a slightly different pose, and swapping between them quickly makes the eye see movement.",
      misconception: "One drawing is the character; it should look like it's moving all by itself.",
      misconceptions: [
        { id: "one-picture", label: "one picture is enough", belief: "a single drawing should look animated on its own" },
        { id: "code-moves-pixels", label: "code bends the drawing", belief: "the code should bend the one picture to make it walk" },
      ],
      beliefs: [
        "it's one picture. a great one. it should just LOOK like it's walking. that's the code's job, surely.",
        "wait, walking is... several pictures? different poses?",
        "so i need a few frames — mid-step, other foot — and show them one after another?",
        "animation is a sequence of frames shown fast, each a slightly different pose. one picture is a statue. i need a flipbook, not a masterpiece.",
      ],
      questions: [
        "think of a cartoon walk — is that one drawing, or a bunch shown in a row?",
        "why does your one perfect picture look frozen even when it 'moves'?",
        "what would you need to draw to show a leg mid-step AND other-foot-forward?",
      ],
      scaffold: "tiny one: a walk animation is one picture, or several shown in a row?",
      spar: "i have one gorgeous frame and my hero looks dead. explain what a flipbook does that my single picture can't.",
      chapter: { title: "Majestically Frozen", tease: "gloam drew one flawless hero. it slides across the floor like a sticker. gloam is devastated and confused." },
      giveaways: ["frames", "several pictures", "sequence of images", "flipbook", "one after another", "different poses"],
      evidence: ["frame", "picture", "image", "sequence", "pose", "flipbook", "several", "swap", "one after", "costume"],
      recap:
        "An animation is several pictures (frames) shown one after another, fast. Each frame is a slightly different pose, and swapping between them quickly makes the eye see movement.",
      notebook: {
        right: ["an animation is several frames shown in a row.", "each frame is a slightly different pose."],
        wrong: "one drawing is the character and should look animated by itself.",
      },
      whatIf: {
        scenario: "what if you want a coin to spin?",
        truth: "Draw a few frames of the coin at different turn angles and show them in sequence — the swap makes it look like it's spinning.",
        misconception: "Draw one coin really well and the code will spin the single picture.",
      },
    },
    {
      id: "swap",
      name: "Code swaps the frames over time",
      truth:
        "A 'play animation' or 'next frame' block cycles the sprite's frames for you on a timer — you give it the frames and a speed, and it keeps swapping them while the animation runs.",
      misconception: "You'd have to manually show each picture yourself at the right instant.",
      misconceptions: [
        { id: "manual-swap", label: "swap each frame by hand", belief: "you have to show each frame yourself at exactly the right moment" },
        { id: "no-speed", label: "speed doesn't matter", belief: "how fast you swap frames doesn't change how it looks" },
      ],
      beliefs: [
        "so i'd show frame 1, then quickly show frame 2, then frame 3... timing each swap myself?",
        "there's a 'play animation' block that cycles the frames for me?",
        "so i hand it the frames and a speed, and it keeps swapping them on its own?",
        "a 'play animation' block cycles my frames on a timer — i give it the pictures and a speed and it swaps them for me. slower speed = a calm stroll, faster = a panic sprint.",
      ],
      questions: [
        "once you've drawn the walk frames, how does the game keep swapping them without you timing each one?",
        "is there a block that plays a set of frames for you?",
        "what does changing the animation speed do to how the walk looks?",
      ],
      scaffold: "small one: once you set an animation playing, who swaps the frames — you, by hand, or the block?",
      spar: "i'm manually showing frame 1, frame 2, frame 3 with my own timing and it looks jerky. explain what a 'play animation' block does instead.",
      chapter: { title: "On A Timer", tease: "gloam is hand-swapping each frame at exactly the right millisecond. it has not blinked in an hour. there is a block for this." },
      giveaways: ["play animation", "cycles the frames", "swaps them for you", "on a timer", "set the speed", "runs the frames"],
      evidence: ["play", "animation", "cycle", "swap", "speed", "fast", "slow", "timer", "frame", "loop", "automatic"],
      recap:
        "A 'play animation' or 'next frame' block cycles the sprite's frames for you on a timer — you give it the frames and a speed, and it keeps swapping them while the animation runs.",
      notebook: {
        right: ["a 'play animation' block cycles the frames for you on a timer.", "the speed sets how fast the frames swap."],
        wrong: "you have to show each frame yourself at exactly the right instant.",
      },
      whatIf: {
        scenario: "what if the hero should sprint faster when a power-up is active?",
        truth: "Play the same walk frames at a higher animation speed — the block swaps them quicker, so the legs pump faster.",
        misconception: "Draw a whole new set of faster frames and swap them by hand.",
      },
    },
    {
      id: "state",
      name: "Different animations for different actions",
      truth:
        "A sprite has a set of animations — idle, walk, jump — and the code plays the one that matches what's happening. When the player presses a key you switch to 'walk'; when they stop you switch back to 'idle'.",
      misconception: "A sprite can only have one animation, so it always looks like it's doing the same thing.",
      misconceptions: [
        { id: "one-anim", label: "only one animation", belief: "a sprite can only ever play one animation" },
        { id: "no-switching", label: "can't switch animations", belief: "you can't change which animation is playing based on what's happening" },
      ],
      beliefs: [
        "so my hero has a walk animation. that's its animation. it walks even when it's standing still, i guess.",
        "a sprite can hold several animations — idle, walk, jump — not just one?",
        "so when the player moves i switch to 'walk', and when they stop i switch back to 'idle'?",
        "a sprite has many animations and the code plays the one matching the action — walk on a keypress, idle when still, jump mid-air. my hero can finally stop 'walking' while standing perfectly still.",
      ],
      questions: [
        "a real game character stands, walks, and jumps differently — how many animations is that?",
        "can a sprite hold more than one animation and switch between them?",
        "when the player stops moving, what should the code switch the animation back to?",
      ],
      scaffold: "quick one: can a sprite have more than one animation (like idle AND walk), or only one?",
      spar: "my hero plays its 'walk' frames even while standing still. explain how switching animations based on the action fixes that.",
      chapter: { title: "Walking In Place", tease: "gloam's hero plays its walk cycle while standing completely still. it looks possessed. it needs a second animation." },
      giveaways: ["different animations", "idle and walk", "switch animation", "play the matching one", "many animations", "change based on"],
      evidence: ["idle", "walk", "jump", "switch", "different", "many", "set animation", "action", "state", "match", "change"],
      recap:
        "A sprite has a set of animations — idle, walk, jump — and the code plays the one that matches what's happening. Press a key, switch to 'walk'; stop, switch back to 'idle'.",
      notebook: {
        right: ["a sprite can hold several animations: idle, walk, jump.", "the code plays the one matching the action."],
        wrong: "a sprite can only have one animation, so it always looks the same.",
      },
      whatIf: {
        scenario: "what if the hero should look different while jumping than while running?",
        truth: "Keep a 'jump' animation and a 'run' animation; when the sprite leaves the ground, switch to 'jump', and back to 'run' on landing.",
        misconception: "Use the one animation for everything; jumping and running look the same.",
      },
    },
  ],
  sequence: {
    conceptId: "swap",
    cards: ["you draw a few frames: mid-step, other foot", "you hand them to a 'play animation' block", "you set an animation speed", "the block swaps the frames on a timer", "you switch animations to match the action"],
    why: "Animation is a sequence of frames, a 'play animation' block swaps them on a timer, and you switch which animation plays per action — so a sprite looks alive instead of a sliding sticker.",
  },
  storyBeats: [
    "the valley is dark. one flawless, frozen hero stands alone.",
    "a little light. two frames swapped, and a leg moved.",
    "the hills are catching the light. sprites are walking, not sliding.",
    "the whole valley is waking up, everything alive with motion.",
    "every candle is lit. idle, walk, jump — gloam's world breathes now.",
  ],
  finale:
    "ok. i get animation. frames in a sequence, a block swaps them on a timer, and i switch animations per action. my hero is alive — it walks when it walks and stands when it stands. you're a good teacher. the sticker era is over.",
};
