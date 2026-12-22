import type { LessonBlueprint } from "./types";

/**
 * Built-in CODING lesson (coding-centre — see CLAUDE.md "CODING-CENTRE PROTÉGÉ"). Purple belt — JavaScript data.
 * A kid who just learned ARRAYS in JavaScript teaches Gloam. Gloam knows block lists but trips on the typed
 * syntax — square brackets, zero-based indexes, .push(). Senior age style (dry, lowercase).
 */
export const arrays: LessonBlueprint = {
  id: "arrays",
  ageStyle: "senior",
  grade: 8,
  topic: "JavaScript arrays",
  topicWords: ["array", "list", "bracket", "index", "zero", "first", "push", "length", "element", "item", "javascript", "square", "position", "add", "value"],
  title: "Arrays in JavaScript",
  subject: "Coding — JavaScript arrays",
  opener:
    "ok so in blocks i had lists, i'm basically an expert. now in javascript i typed 'enemies[1]' to get the first enemy and got the SECOND one. and i used square brackets wrong like four times. the list betrayed me. ...wait, does javascript start counting at a different number?",
  concepts: [
    {
      id: "literal",
      name: "An array is values in square brackets",
      truth:
        "In JavaScript you write an array with square brackets, values separated by commas: 'let enemies = [\"goblin\", \"slime\", \"dragon\"]'. It's the same idea as a block list, just typed with [ ].",
      misconception: "A JavaScript array is written like a block list or needs some special command to create.",
      misconceptions: [
        { id: "wrong-brackets", label: "wrong brackets", belief: "you make an array with ( ) or { }, not square brackets" },
        { id: "need-command", label: "needs a make-list command", belief: "you need a special 'make list' command, you can't just write the values" },
      ],
      beliefs: [
        "a list. i know lists. but how do i even TYPE one? curly braces? parentheses? i've tried them all.",
        "square brackets — [ ] — with commas between the values?",
        "so 'let enemies = [\"goblin\", \"slime\"]' is just a typed list?",
        "an array is values in square brackets, commas between — ['goblin', 'slime', 'dragon']. same as my block list, just typed. the brackets were the whole secret.",
      ],
      questions: [
        "how would you write a list of three enemies as a JavaScript array?",
        "which brackets make an array — ( ), { }, or [ ]?",
        "what separates the values inside an array?",
      ],
      scaffold: "tiny one: a JavaScript array uses which brackets — square [ ], or curly { }?",
      spar: "i keep writing my array with the wrong brackets and getting errors. explain exactly what a JavaScript array looks like.",
      chapter: { title: "Which Brackets", tease: "gloam has tried every kind of bracket to make an array. it has not yet tried the right ones." },
      giveaways: ["square brackets", "[ ]", "brackets with commas", "values in brackets", "array literal"],
      evidence: ["array", "bracket", "square", "[", "]", "comma", "values", "list", "elements", "write"],
      recap:
        "In JavaScript you write an array with square brackets, values separated by commas: 'let enemies = [\"goblin\", \"slime\", \"dragon\"]'. It's the same idea as a block list, just typed with [ ].",
      notebook: {
        right: ["a JavaScript array is values in square brackets: [a, b, c].", "it's the same idea as a block list, just typed."],
        wrong: "you need a special command or curly braces to make an array.",
      },
      whatIf: {
        scenario: "what if you want to store three high scores?",
        truth: "Write them as an array: 'let scores = [100, 80, 55]' — square brackets, commas between the values.",
        misconception: "Use curly braces or a special make-list function.",
      },
    },
    {
      id: "zero-index",
      name: "Indexes start at zero",
      truth:
        "Array positions are numbered from 0, not 1. 'enemies[0]' is the first item, 'enemies[1]' is the second. The last item is at length minus one.",
      misconception: "The first item is at position 1, like counting normally.",
      misconceptions: [
        { id: "starts-at-one", label: "counts from 1", belief: "the first array item is at index 1" },
        { id: "index-is-count", label: "index is the count", belief: "the index of an item is the same as how many-th it is when counting from 1" },
      ],
      beliefs: [
        "i typed enemies[1] for the first one. that's... the first one. that's how counting works.",
        "wait, the FIRST item is at [0]? zero?",
        "so enemies[0] is the first, enemies[1] is the second, and i was always one off?",
        "arrays count from 0 — enemies[0] is the first, [1] the second. the last is at length minus one. i was off by one on everything. the betrayal was just zero-indexing.",
      ],
      questions: [
        "in 'let enemies = [\"goblin\", \"slime\"]', how do you get the goblin — the FIRST one?",
        "what index is the first item of an array at?",
        "if an array has 5 items, what index is the last one at?",
      ],
      scaffold: "small one: the first item of an array is at index 0, or index 1?",
      spar: "i wrote enemies[1] expecting the first enemy and got the second. explain zero-based indexing and what i should write.",
      chapter: { title: "Off By One", tease: "gloam asked for item [1] and got the second one. it blames the array. the array counts from zero, as it always has." },
      giveaways: ["starts at zero", "zero-based", "first is [0]", "index 0", "counts from 0", "off by one"],
      evidence: ["zero", "0", "first", "index", "position", "start", "count", "[0]", "[1]", "last", "length"],
      recap:
        "Array positions are numbered from 0, not 1. 'enemies[0]' is the first item, 'enemies[1]' is the second. The last item is at length minus one.",
      notebook: {
        right: ["array indexes start at 0, so the first item is array[0].", "the last item is at array.length - 1."],
        wrong: "the first item is at index 1, like normal counting.",
      },
      whatIf: {
        scenario: "what if you want the very first high score in 'let scores = [100, 80, 55]'?",
        truth: "Use scores[0] — index 0 is the first item (100), because arrays count from zero.",
        misconception: "Use scores[1], since the first item 'should' be at 1.",
      },
    },
    {
      id: "methods",
      name: "Arrays have built-in tools",
      truth:
        "Arrays come with handy tools you call with a dot: '.push(x)' adds to the end, '.length' is how many items there are, and more. You don't hand-code these; the array already knows how.",
      misconception: "You have to write your own code to add to an array or count it; arrays don't come with tools.",
      misconceptions: [
        { id: "no-tools", label: "no built-in tools", belief: "arrays are just storage; you write all the add/count logic yourself" },
        { id: "push-replaces", label: "push replaces everything", belief: "'.push' overwrites the array instead of adding one item" },
      ],
      beliefs: [
        "to add an enemy i'd... write code that finds the end and sticks it on? by hand?",
        "there's a '.push()' that adds to the end for me? and '.length' counts it?",
        "so 'enemies.push(\"bat\")' adds a bat to the end, and 'enemies.length' tells me how many?",
        "arrays come with tools you call with a dot — .push() adds to the end, .length counts. the array already knows how; i don't rebuild it. the dot is me asking the array to do its own job.",
      ],
      questions: [
        "how would you add a new enemy to the end of the enemies array?",
        "do you write your own code to count an array, or does it already know?",
        "what does 'enemies.push(\"bat\")' do to the array?",
      ],
      scaffold: "quick one: to add one item to the end of an array, you call '.push()' — true or false?",
      spar: "i wrote a whole loop to add one enemy to my array. explain what '.push()' does and why my loop was unnecessary.",
      chapter: { title: "The Array Knows", tease: "gloam hand-wrote fifteen lines to add one item to an array. .push() is one line. gloam is learning this the hard way." },
      giveaways: ["push", ".push()", ".length", "built-in", "methods", "dot", "add to the end", "array tools"],
      evidence: ["push", "length", "method", "dot", "add", "end", "built-in", "tool", "count", "pop", "call"],
      recap:
        "Arrays come with handy tools you call with a dot: '.push(x)' adds to the end, '.length' is how many items there are, and more. You don't hand-code these; the array already knows how.",
      notebook: {
        right: ["'.push(x)' adds an item to the end of an array.", "'.length' tells you how many items it has."],
        wrong: "you have to write your own code to add to or count an array.",
      },
      whatIf: {
        scenario: "what if the player collects a new power-up and it should go in their 'inventory' array?",
        truth: "Call 'inventory.push(\"shield\")' — '.push' adds the shield to the end of the array for you.",
        misconception: "Write a loop to find the end and manually place it there.",
      },
    },
  ],
  sequence: {
    conceptId: "zero-index",
    cards: ["you write an array: ['goblin', 'slime', 'dragon']", "the goblin (first) is at index 0", "the dragon (third) is at index 2", "you add one with 'enemies.push(\"bat\")'", "'enemies.length' tells you how many"],
    why: "A JavaScript array is values in square brackets, its positions count from 0, and it has built-in tools like .push() and .length — so the typed version of a list behaves exactly, once you count from zero.",
  },
  storyBeats: [
    "the valley is dark. an array sits, its brackets all wrong.",
    "a little light. the right brackets, and the goblin answered to [0].",
    "the hills are catching the light. indexes line up, off-by-one gone.",
    "the whole valley is waking up, arrays pushing and counting themselves.",
    "every candle is lit. gloam counts from zero now, like it should.",
  ],
  finale:
    "ok. i get JavaScript arrays. square brackets, count from ZERO, and built-in tools like .push() and .length. the array never betrayed me, i was just one off. you're a good teacher. zero is the first number now, i've made peace with it.",
};
