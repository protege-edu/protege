import type { LessonBlueprint } from "./types";

/**
 * Built-in CODING lesson for the coding-centre version of Protégé (see CLAUDE.md "CODING-CENTRE PROTÉGÉ").
 * A kid who just learned LOOPS (lower-belt, block coding like MakeCode Arcade / Scratch) teaches Gloam.
 * Gloam is a confident little coder who copy-pastes EVERYTHING and has never trusted a loop. Senior age style
 * (dry, lowercase). Hand-written, always-approved, no AI needed to author it — the centre's staff make nothing.
 */
export const loops: LessonBlueprint = {
  id: "loops",
  ageStyle: "senior",
  grade: 8,
  topic: "loops",
  topicWords: ["loop", "repeat", "code", "copy", "paste", "block", "forever", "times", "run", "program", "sprite", "move", "again", "count", "while", "until"],
  title: "What is a loop?",
  subject: "Coding — loops",
  opener:
    "ok so to make my sprite jump 10 times i wrote the jump block 10 times. took a while. my code is like 400 blocks long now but it WORKS. ...why are you looking at me like that.",
  concepts: [
    {
      id: "repeat",
      name: "A loop repeats",
      truth:
        "A loop runs the same code over and over for you, so you write the instruction ONCE instead of copy-pasting it. 'repeat 10' does the block inside it ten times.",
      misconception: "To make something happen 10 times, you have to write it out 10 times.",
      misconceptions: [
        { id: "copy-paste", label: "copy-paste it N times", belief: "to do something ten times you write the block ten times" },
        { id: "loop-is-decoration", label: "a loop is just a box", belief: "the repeat block is just a container, it doesn't actually run the inside more than once" },
      ],
      beliefs: [
        "to do a thing 10 times, you write it 10 times. that's just... how many times it is.",
        "wait. one block can run... more than once?",
        "so i put the jump inside the repeat, and the repeat runs it over and over for me?",
        "a loop runs the code inside it again and again, so i write the jump ONCE. my 400 blocks could've been two. i'm going to lie down.",
      ],
      questions: [
        "so how would YOU make the sprite jump 10 times? be honest, do you copy-paste like me?",
        "what does the 'repeat' block actually do to the blocks inside it?",
        "if i put one jump block inside a repeat, does it jump once or lots of times?",
      ],
      scaffold: "tiny one, forget the rest: does a loop run the code inside it once, or more than once?",
      spar: "i've got ONE jump block, not ten. prove to me it can still make the sprite jump ten times.",
      chapter: { title: "Four Hundred Blocks", tease: "gloam built the same block four hundred times. there is a better way. it is about to hurt." },
      giveaways: ["loop", "repeat block", "over and over", "again and again", "write it once", "only write it once", "don't copy"],
      evidence: ["loop", "repeat", "over and over", "again", "once", "copy", "paste", "run it", "runs it", "multiple", "many times"],
      recap:
        "A loop runs the same code over and over, so you only write the instruction once instead of copy-pasting it. A 'repeat 10' block does the blocks inside it ten times.",
      notebook: {
        right: ["a loop repeats the code inside it.", "you write the block once, the loop runs it many times."],
        wrong: "a loop is just a box you put blocks in; it doesn't repeat anything by itself.",
      },
      whatIf: {
        scenario: "what if you wanted the sprite to spin 100 times? how many blocks do you write with a loop vs without one?",
        truth: "With a loop: one spin block inside a 'repeat 100'. Without a loop: a hundred spin blocks copy-pasted. The loop is one instruction that runs a hundred times.",
        misconception: "Either way you need 100 blocks, because the sprite has to be told to spin each separate time.",
      },
    },
    {
      id: "count",
      name: "The number controls it",
      truth:
        "The number in a loop says HOW MANY times it repeats. To change ten jumps into a hundred, you change ONE number — not the code inside.",
      misconception: "To change how many times it repeats, you have to add or delete the blocks inside.",
      misconceptions: [
        { id: "add-blocks", label: "add blocks to repeat more", belief: "to repeat more times you add more blocks inside the loop" },
        { id: "number-is-label", label: "the number is just a name", belief: "the number on the repeat block is just a label, it doesn't control anything" },
      ],
      beliefs: [
        "to go from 10 jumps to 100 i'd... add 90 more blocks. obviously.",
        "the repeat block has a little number on it. is that... doing something?",
        "so the number is how many times it loops? change the number, change the repeats?",
        "the number on the loop IS the count. 10 → 100 is one edit, not ninety blocks. i have been at war with myself for nothing.",
      ],
      questions: [
        "there's a number on the repeat block. what do you think it's for?",
        "if i want 100 jumps instead of 10, what's the smallest change i can make?",
        "does changing the number change the code inside, or just how many times it runs?",
      ],
      scaffold: "small thing: on a 'repeat 10' block, what does the 10 mean?",
      spar: "i changed the number from 5 to 50 and NOTHING inside the loop changed. so what did i actually just do?",
      chapter: { title: "The Little Number", tease: "there's a number on the loop. gloam has been ignoring it its whole life." },
      giveaways: ["change the number", "the number is how many", "number of times", "just change the number", "one number"],
      evidence: ["number", "count", "how many", "times", "change", "ten", "hundred", "10", "100", "value", "repeat"],
      recap:
        "The number in a loop is how many times it repeats. To go from ten jumps to a hundred, you change that one number — the code inside stays exactly the same.",
      notebook: {
        right: ["the number on a loop = how many times it runs.", "change the number to repeat more or fewer times."],
        wrong: "to repeat more times, you add more blocks inside the loop.",
      },
      whatIf: {
        scenario: "what if your loop says 'repeat 3' but you want the sprite to flash 20 times?",
        truth: "Change the 3 to 20. That one number is the whole count; the flash block inside doesn't change at all.",
        misconception: "You'd copy the flash block until there are 20 of them inside the loop.",
      },
    },
    {
      id: "forever",
      name: "Loops that don't stop",
      truth:
        "Some loops don't count to a number — a 'forever' loop keeps running until the program stops, and a 'while/until' loop runs until something becomes true. That's how a game keeps checking for input every moment.",
      misconception: "Every loop always runs a set number of times and then stops on its own.",
      misconceptions: [
        { id: "always-counts", label: "loops always count", belief: "every loop runs a fixed number of times and then ends by itself" },
        { id: "forever-is-fast", label: "forever just means fast", belief: "a forever loop just means the code runs really fast one time" },
      ],
      beliefs: [
        "every loop counts to a number and stops. that's what a loop IS.",
        "there's a 'forever' block? forever? that sounds like a bug waiting to happen.",
        "so a forever loop just... keeps going, checking stuff over and over while the game runs?",
        "forever loops run until the program stops; while-loops run until something's true. that's how the game watches for my arrow keys every single frame. ok that's actually kind of beautiful.",
      ],
      questions: [
        "how does a game notice the instant i press an arrow key? is it checking a lot?",
        "do you think every loop has to stop after a set number of times?",
        "what would a 'forever' loop be good for in a game?",
      ],
      scaffold: "quick one: does a 'forever' loop count to a number, or just keep going?",
      spar: "if a loop can run forever, how does a game ever actually DO anything else? explain what forever is really for.",
      chapter: { title: "The Loop That Never Ends", tease: "a loop with no number. gloam is deeply suspicious and a little afraid." },
      giveaways: ["forever loop", "runs forever", "keeps running", "until", "while", "until something", "every frame", "keeps checking"],
      evidence: ["forever", "until", "while", "keep", "never stop", "condition", "true", "check", "input", "frame", "game loop", "running"],
      recap:
        "Not every loop counts to a number. A 'forever' loop keeps running until the program stops, and a 'while/until' loop runs until a condition is true — that's how a game checks for your input every moment.",
      notebook: {
        right: ["a forever loop keeps going until the program stops.", "a while/until loop runs until something becomes true."],
        wrong: "every loop runs a set number of times and then stops by itself.",
      },
      whatIf: {
        scenario: "what if a game used 'repeat 500' instead of a forever loop to check for key presses?",
        truth: "It would stop checking after 500 times and then ignore your keys — a forever loop keeps watching for input the whole time the game is running.",
        misconception: "It would be fine, because 500 is a big number so it basically never runs out.",
      },
    },
  ],
  sequence: {
    conceptId: "count",
    cards: ["you write the jump block ONE time", "you put it inside a repeat block", "you set the number to how many jumps you want", "the loop runs the jump that many times", "the sprite jumps, with almost no blocks"],
    why: "A loop runs one instruction over and over, and the number on it sets how many times — so one block plus one number replaces hundreds of copy-pasted blocks.",
  },
  storyBeats: [
    "the valley is dark. one lantern, flickering like a cursor.",
    "a little light. a loop just ran, cleanly, for the first time.",
    "the hills are catching the light. gloam deletes 398 blocks.",
    "the whole valley is waking up, over and over, on purpose.",
    "every candle is lit. the game loop runs forever now.",
  ],
  finale:
    "ok. i get loops. one block instead of four hundred, the number is the count, and some loops run forever on purpose. i'm going back to rewrite everything i've ever made. you're a good teacher. this stays between us.",
};
