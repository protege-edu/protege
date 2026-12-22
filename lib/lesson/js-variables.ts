import type { LessonBlueprint } from "./types";

/**
 * Built-in CODING lesson (coding-centre — see CLAUDE.md "CODING-CENTRE PROTÉGÉ"). Blue belt — JavaScript begins.
 * A kid who just moved from blocks to TYPED JAVASCRIPT variables (let/const) teaches Gloam. Gloam misses dragging
 * blocks and keeps writing variables with no keyword, or changing a const. Senior age style (dry, lowercase).
 */
export const jsVariables: LessonBlueprint = {
  id: "js-variables",
  ageStyle: "senior",
  grade: 8,
  topic: "JavaScript variables",
  topicWords: ["let", "const", "variable", "javascript", "typed", "declare", "name", "value", "assign", "equals", "change", "code", "reassign", "keyword", "text"],
  title: "let and const in JavaScript",
  subject: "Coding — JavaScript variables",
  opener:
    "so no more dragging blocks, we TYPE it now, very grown up. i wrote 'score = 0' and the computer got mad at me. in blocks i just made a variable and it appeared. now there are words — 'let', 'const' — in front and i don't know why they're there. ...they do something, don't they.",
  concepts: [
    {
      id: "declare",
      name: "You declare a variable with let or const",
      truth:
        "In JavaScript you create a variable by declaring it with a keyword — 'let score = 0' or 'const name = \"Ivy\"'. The keyword tells JavaScript you're making a new variable, and the = gives it a starting value.",
      misconception: "A variable in JavaScript is the same as in blocks — it just appears when you name it, no keyword needed.",
      misconceptions: [
        { id: "no-keyword", label: "no keyword needed", belief: "you can just write 'score = 0' and the variable appears, like in blocks" },
        { id: "equals-is-equal", label: "= means 'is equal to'", belief: "the = in 'let x = 5' is asking whether x equals 5" },
      ],
      beliefs: [
        "i wrote 'score = 0'. in blocks that made a variable. why is typing it suddenly a whole production.",
        "so i put 'let' in front to tell javascript i'm making a NEW variable?",
        "so 'let score = 0' declares score and sets it to 0, and the = is doing the setting?",
        "you declare a variable with 'let' or 'const' and the = gives it a starting value. the keyword is me saying 'this is new'. '=' stores, it doesn't ask a question.",
      ],
      questions: [
        "in JavaScript, what do you put in front of a brand-new variable's name?",
        "why did 'score = 0' upset the computer when the same thing worked in blocks?",
        "in 'let score = 0', what is the = actually doing?",
      ],
      scaffold: "tiny one: in JavaScript, you make a new variable with a keyword like 'let' — true or false?",
      spar: "i typed 'coins = 5' with no keyword and got an error. explain what 'let' in front would have told JavaScript.",
      chapter: { title: "Words In Front", tease: "gloam typed a variable the way it dragged one. javascript wanted a keyword. gloam is offended." },
      giveaways: ["let", "const", "declare", "keyword in front", "make a new variable", "= stores the value"],
      evidence: ["let", "const", "declare", "keyword", "variable", "new", "value", "=", "assign", "name", "store"],
      recap:
        "In JavaScript you create a variable by declaring it with a keyword — 'let score = 0' or 'const name = \"Ivy\"'. The keyword tells JavaScript you're making a new variable, and the = gives it a starting value.",
      notebook: {
        right: ["you declare a JavaScript variable with 'let' or 'const'.", "the = gives the new variable a starting value."],
        wrong: "a variable just appears when you name it; no keyword is needed in JavaScript.",
      },
      whatIf: {
        scenario: "what if you need a variable for the player's name at the start of the game?",
        truth: "Declare it: 'let playerName = \"Ivy\"'. The 'let' makes the new variable; the = sets its first value.",
        misconception: "Just write 'playerName = \"Ivy\"' — the keyword isn't needed in JavaScript.",
      },
    },
    {
      id: "let-vs-const",
      name: "let can change, const cannot",
      truth:
        "Use 'let' for a value that will change (like a score), and 'const' for one that won't (like a player's name set once). Trying to reassign a const is an error — that's the whole point of const.",
      misconception: "let and const are two words for the same thing; it doesn't matter which you pick.",
      misconceptions: [
        { id: "interchangeable", label: "let and const are the same", belief: "let and const mean the same thing, pick either" },
        { id: "const-is-constant-value", label: "const means the value is a number", belief: "const is only for numbers that don't move, not any kind of fixed value" },
      ],
      beliefs: [
        "let, const, whatever. they both make a variable. i'll just use 'let' for everything and never think about it.",
        "const means i CAN'T change it later? and let means i can?",
        "so a score should be 'let' because it goes up, and a fixed name should be 'const'?",
        "'let' is for things that change, 'const' is for things that don't — and reassigning a const is an error. that error is const doing its job, not fighting me.",
      ],
      questions: [
        "the score goes up during the game — would you declare it with 'let' or 'const'?",
        "what's the difference between 'let' and 'const'?",
        "what happens if you try to change a 'const' later?",
      ],
      scaffold: "small one: which one lets you change the value later — 'let', or 'const'?",
      spar: "i declared the score with 'const' and now i can't make it go up. explain which keyword i needed and why const stopped me.",
      chapter: { title: "This One Won't Budge", tease: "gloam declared its score 'const' and now it is furious the score won't change. const is working exactly as intended." },
      giveaways: ["let changes", "const can't change", "const is fixed", "use let for", "use const for", "reassign a const"],
      evidence: ["let", "const", "change", "fixed", "constant", "reassign", "won't", "can't", "same", "pick"],
      recap:
        "Use 'let' for a value that will change (like a score), and 'const' for one that won't (like a player's name set once). Trying to reassign a const is an error — that's the whole point of const.",
      notebook: {
        right: ["'let' is for values that will change; 'const' for values that won't.", "reassigning a const is an error, on purpose."],
        wrong: "let and const mean the same thing; it doesn't matter which you use.",
      },
      whatIf: {
        scenario: "what if the max number of lives is always 3 and never changes, but the current lives goes up and down?",
        truth: "Use 'const maxLives = 3' (it never changes) and 'let lives = 3' (it changes as the player loses and gains lives).",
        misconception: "Use 'let' for both; const vs let makes no real difference.",
      },
    },
    {
      id: "reassign",
      name: "Change a let without re-declaring it",
      truth:
        "Once a variable exists, you change it by writing its name and = with the new value — 'score = score + 1' — WITHOUT 'let' again. You only declare it once; after that you just reassign.",
      misconception: "Every time you change a variable you write 'let' in front again.",
      misconceptions: [
        { id: "redeclare", label: "re-declare to change", belief: "you write 'let' again each time you change the variable" },
        { id: "cant-use-itself", label: "a variable can't use itself", belief: "you can't write 'score = score + 1' because score is on both sides" },
      ],
      beliefs: [
        "to add a point i'd write 'let score = score + 1'. with 'let'. every time. like i'm making it fresh.",
        "wait, i only use 'let' the FIRST time? after that just 'score = ...'?",
        "so 'score = score + 1' reads the old score, adds one, and stores it back, no 'let' needed?",
        "i declare with 'let' once; after that i just reassign — 'score = score + 1'. writing 'let' again actually makes a brand-new, confusing variable. 'score = score + 1' reads the old value then stores the new one.",
      ],
      questions: [
        "once the score exists, how do you add one to it — with 'let' again, or just the name?",
        "does 'score = score + 1' make sense, with score on both sides?",
        "how many times do you use 'let' for one variable across the whole program?",
      ],
      scaffold: "quick one: after you declare a variable, do you write 'let' again every time you change it?",
      spar: "i keep writing 'let score = score + 1' every time i score and getting weird bugs. explain why the second 'let' is the problem.",
      chapter: { title: "Only Declare Once", tease: "gloam writes 'let' in front of its score every single time it changes it. it has accidentally made forty different scores." },
      giveaways: ["without let", "only declare once", "just the name", "reassign", "no let again", "name equals new value"],
      evidence: ["reassign", "without", "once", "name", "=", "no let", "change", "again", "update", "score"],
      recap:
        "Once a variable exists, you change it by writing its name and = with the new value — 'score = score + 1' — without 'let' again. You only declare it once; after that you just reassign.",
      notebook: {
        right: ["you declare a variable with 'let' only once.", "after that you change it by name: 'score = score + 1', no 'let'."],
        wrong: "you write 'let' in front every time you change a variable.",
      },
      whatIf: {
        scenario: "what if the player takes damage and health should drop by 10?",
        truth: "Reassign it: 'health = health - 10' — no 'let', since health already exists. It reads the old health and stores the new one.",
        misconception: "Write 'let health = health - 10' each time they take damage.",
      },
    },
  ],
  sequence: {
    conceptId: "declare",
    cards: ["you declare it once: 'let score = 0'", "'let' tells JavaScript it's a new variable", "the = gives it a starting value", "later you reassign: 'score = score + 1'", "no 'let' the second time — it already exists"],
    why: "In JavaScript you declare a variable once with let or const, const for values that won't change and let for those that will, then reassign a let by name without the keyword — so one variable grows cleanly instead of being re-made each time.",
  },
  storyBeats: [
    "the valley is dark. a lone '=' sign glows, misunderstood.",
    "a little light. a 'let' was typed, and a variable was born.",
    "the hills are catching the light. let and const, each in its place.",
    "the whole valley is waking up, values changing cleanly.",
    "every candle is lit. declared once, reassigned forever.",
  ],
  finale:
    "ok. i get JavaScript variables. declare with let or const, const for the unmoving stuff, and reassign a let by name without the keyword. i stopped making forty secret scores. typing isn't so bad. you're a good teacher.",
};
