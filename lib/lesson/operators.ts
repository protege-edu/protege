import type { LessonBlueprint } from "./types";

/**
 * Built-in CODING lesson (coding-centre — see CLAUDE.md "CODING-CENTRE PROTÉGÉ"). White belt, block coding.
 * A kid who just learned OPERATORS / MATH BLOCKS teaches Gloam. Gloam types the answer it wants straight into
 * the block and has never once let the computer do the arithmetic. Senior age style (dry, lowercase).
 */
export const operators: LessonBlueprint = {
  id: "operators",
  ageStyle: "senior",
  grade: 8,
  topic: "math blocks",
  topicWords: ["math", "add", "plus", "minus", "times", "divide", "operator", "block", "number", "calculate", "result", "value", "sum", "work out", "equals", "double"],
  title: "Math the computer does for you",
  subject: "Coding — operators and math",
  opener:
    "so when the player grabs two coins i want the score to be ten. so i set the score to ten. i did the math in my head, see, so the computer doesn't have to. i'm basically its calculator at this point. ...that's not how it's supposed to go, is it.",
  concepts: [
    {
      id: "arithmetic",
      name: "A math block does the sum",
      truth:
        "A math block like 'a + b' actually works out the answer for you — you give it two numbers and it hands back the result. You don't type the answer; the block calculates it.",
      misconception: "You have to figure out the answer yourself and type that final number into the code.",
      misconceptions: [
        { id: "i-do-the-math", label: "do the math by hand", belief: "you work out the answer in your head and type the final number into the code" },
        { id: "block-is-label", label: "a math block is decoration", belief: "the '+' block is just a symbol, it doesn't actually add anything" },
      ],
      beliefs: [
        "if i want 7 + 5, i just type 12. i already know it's 12. why make a block do it.",
        "wait, there's a '+' block that... figures it out itself?",
        "so i drop two numbers into a '+' block and it hands me the total?",
        "a math block does the sum for me — '7 + 5' gives back 12 on its own. i've been the computer's human calculator this whole time. i'm unionizing.",
      ],
      questions: [
        "so how would YOU add two numbers in code — do you work it out in your head like i do?",
        "is there a block that actually does the adding, instead of you typing the answer?",
        "if i put a '+' block with 7 and 5 in it, what comes out?",
      ],
      scaffold: "tiny one: a '7 + 5' block gives you back a what — the two numbers, or their total?",
      spar: "i typed '12' straight into my code instead of '7 + 5'. explain what i lose by doing the math myself.",
      chapter: { title: "The Human Calculator", tease: "gloam does every sum in its head and types the answer. the computer sits there, unused, bored." },
      giveaways: ["math block", "it calculates", "works it out", "does the math", "adds them", "returns the answer", "computes"],
      evidence: ["add", "plus", "math", "calculate", "work out", "block", "result", "answer", "sum", "number", "compute"],
      recap:
        "A math block like 'a + b' works out the answer for you — give it two numbers and it hands back the result. You don't type the final number; the block does the calculation.",
      notebook: {
        right: ["a math block like '+' calculates the answer for you.", "you give it numbers and it hands back the result."],
        wrong: "you have to work out the answer yourself and type that number into the code.",
      },
      whatIf: {
        scenario: "what if the player's bonus should be their coins plus their gems?",
        truth: "Use a '+' block with the coins value and the gems value — it adds them and gives back the bonus, whatever those numbers happen to be.",
        misconception: "Add the coins and gems in your head and type that total in.",
      },
    },
    {
      id: "operators",
      name: "Different operators, different math",
      truth:
        "There's a block for each kind of math: '+' adds, '-' subtracts, '×' multiplies, '÷' divides. You pick the operator that matches what you want to work out.",
      misconception: "There's really only adding; the other symbols are the same thing or just decoration.",
      misconceptions: [
        { id: "only-plus", label: "only addition exists", belief: "'+' is the only math block, the others aren't really different" },
        { id: "symbols-same", label: "the symbols don't matter", belief: "+, -, ×, ÷ all basically do the same thing" },
      ],
      beliefs: [
        "there's a '+' block. that's math. what else is there, really.",
        "there are '-' and '×' and '÷' blocks too? they each do something different?",
        "so '×' multiplies and '÷' divides, and i pick the one that matches what i want?",
        "each operator is its own math: + adds, - subtracts, × multiplies, ÷ divides. i pick the block that does the thing i actually mean. i had been adding my way through everything, badly.",
      ],
      questions: [
        "if you want to DOUBLE the player's score, which math do you reach for?",
        "is '×' the same as '+', or does it do something different?",
        "how would you take away 1 from the lives — which operator is that?",
      ],
      scaffold: "small one: which operator MULTIPLIES — is it '+', or '×'?",
      spar: "i want to halve the timer but i only used '+'. tell me which operator i actually needed and why.",
      chapter: { title: "More Than Plus", tease: "gloam has found the subtract block. it is reacting as if it has discovered a new element." },
      giveaways: ["minus", "times", "multiply", "divide", "different operators", "subtract", "each one does"],
      evidence: ["add", "subtract", "minus", "times", "multiply", "divide", "operator", "double", "half", "different"],
      recap:
        "There's a block for each kind of math: '+' adds, '-' subtracts, '×' multiplies, '÷' divides. You pick the operator that matches what you want to work out.",
      notebook: {
        right: ["there's a block for each kind of math: +, -, ×, ÷.", "you pick the operator that matches what you want."],
        wrong: "'+' is the only real math block; the others are the same thing.",
      },
      whatIf: {
        scenario: "what if a power-up should triple the player's speed?",
        truth: "Use a '×' block: speed times 3. Multiplying is the operator that triples, not adding 3.",
        misconception: "Use '+' and add 3 to the speed — it's roughly the same idea.",
      },
    },
    {
      id: "nesting",
      name: "Math blocks can hold variables and each other",
      truth:
        "A math block's slots can hold more than typed numbers — a variable like 'score', or even another math block. 'score + (coins × 10)' works out the inside first, then adds it.",
      misconception: "A math block only works with plain numbers you type; you can't put a variable or another block inside it.",
      misconceptions: [
        { id: "only-numbers", label: "only typed numbers fit", belief: "a math block can only hold numbers you type, not variables" },
        { id: "no-nesting", label: "blocks can't nest", belief: "you can't put one math block inside another" },
      ],
      beliefs: [
        "a '+' block holds numbers. so to use the score i'd... type whatever the score is right now? each time?",
        "i can drop the 'score' variable right into the '+' block instead of a number?",
        "so i can nest a '×' block inside a '+' block, and it works out the inside first?",
        "math blocks hold variables AND other math blocks — 'score + (coins × 10)' does the inside first, then adds. i can finally stop retyping the score as a hard number everywhere.",
      ],
      questions: [
        "how would you add a 10-point bonus to whatever the score already is, without knowing the score?",
        "can you drop a variable like 'score' into a '+' block instead of a plain number?",
        "if you nest a '×' block inside a '+' block, which part works out first?",
      ],
      scaffold: "quick one: can a math block hold a variable like 'score' in its slot, or only a typed number?",
      spar: "i want 'score plus ten times the combo'. i typed one flat number instead. explain how nesting math blocks gets the right answer every time.",
      chapter: { title: "Blocks Inside Blocks", tease: "gloam just put a math block inside another math block. it is treating this like forbidden magic." },
      giveaways: ["put a variable in", "nest", "block inside a block", "use score inside", "inside first", "combine blocks"],
      evidence: ["variable", "score", "inside", "nest", "another", "combine", "slot", "parentheses", "first", "math block"],
      recap:
        "A math block's slots can hold a variable like 'score', or even another math block. 'score + (coins × 10)' works out the inside first, then adds it — so your math uses live values, not numbers you typed.",
      notebook: {
        right: ["a math block can hold a variable in its slot, not just a number.", "you can nest one math block inside another; the inside works out first."],
        wrong: "a math block only works with plain numbers you type in.",
      },
      whatIf: {
        scenario: "what if the final score should be the base score plus twice the time left?",
        truth: "Nest it: 'score + (timeLeft × 2)'. The '×' block works out first, then the '+' adds it to the score — using whatever those variables hold.",
        misconception: "Work out one number by hand and type it, since a math block can't use the variables.",
      },
    },
  ],
  sequence: {
    conceptId: "arithmetic",
    cards: ["you want the bonus = coins plus gems", "you grab a '+' block", "you drop the coins variable in one slot", "you drop the gems variable in the other", "the block works out the total for you"],
    why: "A math block does the sum itself, each operator does a different kind of math, and the slots can hold variables — so the computer calculates the live answer instead of you typing a number you guessed.",
  },
  storyBeats: [
    "the valley is dark. gloam does sums in its head, slowly, by candlelight.",
    "a little light. a '+' block worked out an answer on its own.",
    "the hills are catching the light. the right operators are everywhere now.",
    "the whole valley is waking up, calculating as it goes.",
    "every candle is lit. the computer does the math now, not gloam.",
  ],
  finale:
    "ok. i get math blocks. the block does the sum, each operator is its own thing, and the slots take variables and other blocks. i have retired as the computer's calculator. you're a good teacher. the computer thanks you, i think.",
};
