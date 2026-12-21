import type { LessonBlueprint } from "./types";

/**
 * Built-in CODING lesson #5 (coding-centre — see CLAUDE.md "CODING-CENTRE PROTÉGÉ").
 * A kid who just learned FUNCTIONS (your own named block) teaches Gloam. Gloam copy-pastes the SAME group of
 * ten blocks everywhere and has never made its own block. Senior age style (dry, lowercase).
 */
export const functions: LessonBlueprint = {
  id: "functions",
  ageStyle: "senior",
  grade: 8,
  topic: "functions",
  topicWords: ["function", "block", "call", "name", "reuse", "group", "make", "define", "run", "code", "repeat", "copy", "fix", "change", "method"],
  title: "Make your own block",
  subject: "Coding — functions",
  opener:
    "so every time an enemy spawns, i paste the same ten blocks: set health, set speed, pick a color, set size... i've pasted it like thirty times. if i change one thing i have to find all thirty. it's fine. i've accepted this life. ...have i though.",
  concepts: [
    {
      id: "make",
      name: "A function is a block you make",
      truth:
        "A function is your OWN named block: you group some code together, give it a name like 'spawnEnemy', and now you have a new block that does all of it.",
      misconception: "You can only use the blocks the editor gives you; you can't make your own.",
      misconceptions: [
        { id: "only-builtin", label: "only built-in blocks", belief: "you can only use the blocks that come with the editor, you can't make new ones" },
        { id: "function-is-folder", label: "a function is just a folder", belief: "a function just stores blocks, it doesn't become a block you can run" },
      ],
      beliefs: [
        "you use the blocks you're given. that's the whole set. i don't get to invent blocks.",
        "wait, i can take my ten blocks and... make them into ONE block? with a name?",
        "so i group the spawn code, call it 'spawnEnemy', and now that's a block i can use?",
        "a function is my own named block — group the code, name it 'spawnEnemy', and it's a real block now. i've been a block consumer. i could've been a block PRODUCER.",
      ],
      questions: [
        "those ten blocks you paste for every enemy — what if they could be one block?",
        "can you make your own block, or only use the ones in the editor?",
        "what does giving a group of blocks a name actually get you?",
      ],
      scaffold: "tiny one: a function is a group of code with a... what, that makes it its own block?",
      spar: "i've got ten blocks i paste everywhere. tell me how to turn that pile into one block i made myself.",
      chapter: { title: "Block Consumer", tease: "gloam has pasted the same ten blocks thirty times. it did not know it could just... make a block." },
      giveaways: ["function", "your own block", "make a block", "group the code", "give it a name", "named block", "define"],
      evidence: ["function", "block", "make", "name", "group", "own", "define", "create", "method"],
      recap:
        "A function is your own named block: you group some code, give it a name like 'spawnEnemy', and now you have a new block that runs all of it.",
      notebook: {
        right: ["a function is a group of code you give a name.", "once named, it becomes a block you can use."],
        wrong: "you can only use the blocks the editor gives you; you can't make your own.",
      },
      whatIf: {
        scenario: "what if the same five blocks make the player flash and lose a life every time they're hit?",
        truth: "Group those five into a function called 'getHurt' — now it's one block that does the whole flash-and-lose-a-life.",
        misconception: "You'd just keep those five blocks together and copy them wherever the player can get hit.",
      },
    },
    {
      id: "call",
      name: "Call it anywhere, as often as you like",
      truth:
        "Once a function exists, you CALL it by name wherever you need it — one 'spawnEnemy' block instead of ten pasted ones, as many times as you want.",
      misconception: "You'd still have to copy the whole group of blocks into each place you use it.",
      misconceptions: [
        { id: "still-paste", label: "still paste the group", belief: "even with a function you still copy all its blocks into each spot" },
        { id: "once-only", label: "use it once", belief: "a function can only be used in one place" },
      ],
      beliefs: [
        "ok but to USE it in ten places i... paste the function ten times? so same problem?",
        "i just write 'spawnEnemy' and it runs the whole thing?",
        "so one 'spawnEnemy' block, used in as many places as i want, runs all ten blocks each time?",
        "you CALL the function by name — one 'spawnEnemy' block does the whole pile, anywhere, any number of times. my thirty pastes become thirty one-word calls.",
      ],
      questions: [
        "once you've made the 'spawnEnemy' block, how do you use it in a bunch of places?",
        "do you paste the whole function each time, or just call it by name?",
        "can you call the same function more than once?",
      ],
      scaffold: "small one: to use a function somewhere, do you paste all its blocks, or just call its name?",
      spar: "i made a 'spawnEnemy' function but my code is still huge because i pasted it everywhere. what should i have written instead?",
      chapter: { title: "Just Say the Name", tease: "gloam made a function. then pasted the whole function thirty times. we are getting there." },
      giveaways: ["call it", "call the function", "by name", "use it anywhere", "one block", "reuse", "just the name"],
      evidence: ["call", "use", "name", "anywhere", "reuse", "one block", "run it", "invoke", "wherever"],
      recap:
        "Once a function exists, you call it by name wherever you need it — one 'spawnEnemy' block instead of ten pasted ones, as many times as you like.",
      notebook: {
        right: ["you call a function by its name to run it.", "one function can be called in many places."],
        wrong: "you still have to paste all the function's blocks into each place you use it.",
      },
      whatIf: {
        scenario: "what if ten different enemies all need that same spawn setup?",
        truth: "Call 'spawnEnemy' ten times — one block each — instead of pasting the ten setup blocks ten times over.",
        misconception: "Paste the spawn blocks under each enemy, since each one needs its own copy.",
      },
    },
    {
      id: "fix",
      name: "Fix it once, everywhere updates",
      truth:
        "Because every call runs the SAME function, you change the code in ONE place and every call updates — no hunting down thirty copies to fix a bug.",
      misconception: "To change how it behaves, you'd have to fix every copy of the code yourself.",
      misconceptions: [
        { id: "fix-each", label: "fix every copy", belief: "to change the behavior you edit every place it's used" },
        { id: "calls-drift", label: "calls can differ", belief: "each call has its own version that can be different" },
      ],
      beliefs: [
        "so if i want enemies faster, i change the speed in... all thirty spots. as usual. forever.",
        "wait, i change the function ONCE and every enemy gets faster?",
        "so every 'spawnEnemy' call runs the one function, so fixing the function fixes them all?",
        "every call runs the same function, so i change speed in ONE place and all thirty enemies update. i used to fix bugs thirty times and miss two. i do not miss that.",
      ],
      questions: [
        "a bug in your enemy setup — with a function, how many places do you fix it?",
        "if you change the function, do all the calls change too, or just one?",
        "why is a function safer than thirty pasted copies when something needs fixing?",
      ],
      scaffold: "quick one: change the code inside a function once — how many of its calls get the change?",
      spar: "my enemies have a bug. i've got a 'spawnEnemy' function. why is this a one-line fix now instead of a thirty-line hunt?",
      chapter: { title: "Fix It Once", tease: "gloam once fixed the same bug thirty times. and still missed two. never again." },
      giveaways: ["fix once", "change once", "one place", "all update", "every call changes", "single place"],
      evidence: ["fix", "change", "once", "one place", "update", "all", "every", "single", "maintain"],
      recap:
        "Because every call runs the same function, you change its code in ONE place and every call updates — no hunting down thirty copies to fix a bug.",
      notebook: {
        right: ["change a function once and every call updates.", "one source of code instead of many copies."],
        wrong: "to change how it behaves, you fix every place the code was pasted.",
      },
      whatIf: {
        scenario: "what if you decide every enemy should also play a sound when it spawns?",
        truth: "Add the sound inside 'spawnEnemy' once — every call now plays it, with no other edits.",
        misconception: "Add the sound block to each of the thirty spawn spots yourself.",
      },
    },
  ],
  sequence: {
    conceptId: "call",
    cards: ["you group the ten spawn blocks", "you name the group 'spawnEnemy'", "now it's your own block", "you call 'spawnEnemy' wherever you need it", "change it once, every enemy updates"],
    why: "A function turns a group of code into one named block you can call anywhere, as often as you like, and fixing the one function fixes every call — so you stop copy-pasting and stop fixing the same bug thirty times.",
  },
  storyBeats: [
    "the valley is dark. the same ten blocks, pasted, everywhere.",
    "a little light. ten blocks just became one.",
    "the hills are catching the light. one block, called again and again.",
    "the whole valley is waking up, tidier than it's ever been.",
    "every candle is lit. one fix, and everything updates.",
  ],
  finale:
    "ok. i get functions. make my own block, call it by name anywhere, fix it once. my thirty pastes are now one tidy function. i have never been this organized. you're a good teacher. the enemies thank you too.",
};
