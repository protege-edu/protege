import type { LessonBlueprint } from "./types";

/**
 * JR coding lesson (ages 5–7) — the coding-centre "JR mode" (see CLAUDE.md "CODING-CENTRE PROTÉGÉ").
 * ageStyle "little" auto-activates the under-13 NO-LIVE-AI engine (localTurn), read-aloud, the big mic (voice,
 * no typing), tappable choices, and the painted bright meadow world — all already wired. This is just the
 * pre-vetted CONTENT: a tiny, gentle "what do loops do?" a 5–7-year-old can teach a silly little Gloam.
 * Short words, short sentences. Gloam is cheerful and very easily amazed.
 */
export const jrLoops: LessonBlueprint = {
  id: "jr-loops",
  ageStyle: "little",
  grade: 1,
  topic: "loops",
  topicWords: ["loop", "again", "repeat", "same", "jump", "block", "code", "over", "number", "times", "many"],
  title: "What do loops do?",
  subject: "Coding — loops (ages 5–7)",
  opener: "i want my bunny to jump and jump and jump! so i put the jump block down lots and lots of times. my hand is tired. is there a better way?",
  concepts: [
    {
      id: "again",
      name: "A loop does it again",
      truth: "A loop does the same thing again and again for you. You put the block in once, and the loop runs it over and over.",
      misconception: "To jump lots of times, you have to put the jump block down lots of times.",
      misconceptions: [
        { id: "lots-of-blocks", label: "lots of blocks", belief: "you put the block down lots of times to do it lots of times" },
      ],
      beliefs: [
        "to jump ten times i put ten jumps. my hand hurts.",
        "ooh! one block can go... again and again?",
        "so the loop does my jump over and over for me?",
        "a loop does it again and again! one jump, lots of jumps! my hand is SO happy!",
      ],
      questions: [
        "how would you make the bunny jump lots of times?",
        "does a loop do a thing one time, or again and again?",
        "what goes inside the loop to make the bunny jump?",
      ],
      scaffold: "little one: does a loop do a thing once, or again and again?",
      spar: "i only have one jump block. can a loop still make the bunny jump a lot?",
      chapter: { title: "Jump Again!", tease: "gloam put the jump block down a hundred times. its little hand is very tired." },
      giveaways: ["again and again", "over and over", "loop does it", "repeats"],
      evidence: ["again", "over and over", "same", "repeat", "many", "lots", "loop", "keeps"],
      recap: "A loop does the same thing again and again. You put the jump block in one time, and the loop runs it over and over.",
      notebook: {
        right: ["a loop does the same thing again and again.", "you put the block in once."],
        wrong: "you put the jump block down lots and lots of times.",
      },
      whatIf: {
        scenario: "what if you want the bunny to spin again and again?",
        truth: "Put one spin block in a loop — the loop spins the bunny over and over.",
        misconception: "Put lots and lots of spin blocks, one for each spin.",
      },
    },
    {
      id: "howmany",
      name: "The number says how many",
      truth: "The number on the loop says how many times. A big number means lots of times. A small number means a few.",
      misconception: "The loop always does the same number of times, no matter what.",
      misconceptions: [
        { id: "always-same", label: "always the same", belief: "a loop always does it the same amount, you can't change it" },
      ],
      beliefs: [
        "the loop just... goes. i don't get to say how many.",
        "there's a little number on it? what does it do?",
        "so the number is how many jumps? ten means ten?",
        "the number says how many! big number, lots of jumps! i can pick now!",
      ],
      questions: [
        "how does the loop know how many times to jump?",
        "there is a little number on the loop. what is it for?",
        "if you want MORE jumps, do you make the number big or small?",
      ],
      scaffold: "little one: a big number means lots of jumps, or a few?",
      spar: "my bunny jumped three times but i wanted ten. what should i change?",
      chapter: { title: "The Little Number", tease: "there is a tiny number on the loop. gloam never knew it meant anything." },
      giveaways: ["the number", "how many", "number of times", "bigger number"],
      evidence: ["number", "how many", "times", "count", "big", "small", "more", "ten", "three"],
      recap: "The number on the loop says how many times. A big number means lots of times. A small number means just a few.",
      notebook: {
        right: ["the number says how many times.", "a big number means lots of times."],
        wrong: "the loop always does the same number of times.",
      },
      whatIf: {
        scenario: "what if you want the bunny to jump a LOT more?",
        truth: "Make the number bigger — the loop does it that many times.",
        misconception: "You can't change it; the loop always jumps the same amount.",
      },
    },
  ],
  sequence: {
    conceptId: "again",
    cards: ["you put one jump block down", "you put it inside a loop", "you pick a number, like ten", "the loop jumps the bunny ten times", "the bunny jumps and jumps!"],
    why: "A loop does one block again and again, and the number says how many times — so one jump plus one number makes the bunny jump a lot.",
  },
  storyBeats: ["the meadow is quiet. one little lantern.", "a little light! the bunny jumped!", "the flowers are waking up. so many jumps!", "the whole meadow is shiny now.", "every candle is lit! hooray!"],
  finale: "yay! i get loops! one block, the loop does it again and again, and the number says how many! my hand is all better now. you are the BEST teacher!",
};
