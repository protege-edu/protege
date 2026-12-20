import type { LessonBlueprint } from "./types";

/**
 * Built-in CODING lesson #2 (coding-centre version — see CLAUDE.md "CODING-CENTRE PROTÉGÉ").
 * A kid who just learned VARIABLES teaches Gloam. Gloam wrote "0" for the score and cannot work out how to
 * make it go up — it thinks a number in code is just... the number. Senior age style (dry, lowercase).
 */
export const variables: LessonBlueprint = {
  id: "variables",
  ageStyle: "senior",
  grade: 8,
  topic: "variables",
  topicWords: ["variable", "value", "score", "store", "change", "set", "number", "box", "name", "remember", "count", "points", "lives", "code", "block"],
  title: "What is a variable?",
  subject: "Coding — variables",
  opener:
    "so my game shows the score as 0. perfect score, very clean. the problem is it stays 0 forever. i wrote a zero. it is a zero. that's just what a zero does. ...you're smiling. why.",
  concepts: [
    {
      id: "store",
      name: "A variable holds a value",
      truth:
        "A variable is a named box that remembers a value for you — like a box labelled 'score' that holds a number. The code can look inside it any time.",
      misconception: "A number in code is just typed there; it can't remember or stand for anything.",
      misconceptions: [
        { id: "number-is-fixed", label: "a number is just a number", belief: "a number written in code is fixed, it can't remember or change" },
        { id: "no-names", label: "code can't name things", belief: "you can't give a value a name like 'score', numbers are just numbers" },
      ],
      beliefs: [
        "the score is 0. i typed 0. it is the number 0. what else would it be.",
        "wait, you can put a value in a... box? with a name?",
        "so 'score' is a labelled box, and whatever number is inside it is the score right now?",
        "a variable is a named box that holds a value — 'score' holds a number, and the code reads the box. i've been typing the box's CONTENTS and calling it a day.",
      ],
      questions: [
        "how would YOU keep track of the score so it can actually go up? i clearly have no idea.",
        "if i want the game to remember the score, what do i need to make?",
        "what's the point of giving a number a name like 'score'?",
      ],
      scaffold: "tiny one: a variable is like a box with a what on it?",
      spar: "i've got a plain '0' typed in my game. explain what a 'score' variable gives me that my typed 0 never could.",
      chapter: { title: "The Permanent Zero", tease: "gloam's score has been 0 for three weeks. it thinks that's the number's fault." },
      giveaways: ["variable", "a box", "named box", "stores", "holds a value", "remembers", "container", "label"],
      evidence: ["variable", "box", "store", "hold", "value", "name", "remember", "label", "container", "keep"],
      recap:
        "A variable is a named box that holds a value — like a box labelled 'score' that remembers a number. Your code can look in the box any time to see what it holds.",
      notebook: {
        right: ["a variable is a named box that holds a value.", "'score' can hold a number that the game remembers."],
        wrong: "a variable is the same as just typing a number; it can't remember anything.",
      },
      whatIf: {
        scenario: "what if your game needs to remember how many lives the player has left?",
        truth: "Make a variable called 'lives' that holds a number. The game reads and updates that box as the player loses or gains lives.",
        misconception: "Just type the number of lives wherever you need it — a variable wouldn't help.",
      },
    },
    {
      id: "change",
      name: "You can change it",
      truth:
        "You change what's in the box with 'set' (put a new value in) or 'change by' (add or subtract). 'change score by 1' adds one to whatever is already in it.",
      misconception: "To change the score you'd have to rewrite the program or make a brand new number.",
      misconceptions: [
        { id: "rewrite", label: "rewrite to change", belief: "to change a value you rewrite the code or type a different number everywhere" },
        { id: "new-each-time", label: "a new box each time", belief: "every new score needs a brand new variable" },
      ],
      beliefs: [
        "to make the score 1, i'd... delete the 0 and type a 1. every single time. by hand.",
        "there's a 'change by 1' block? that... changes the box?",
        "so 'change score by 1' takes what's in the box and adds one?",
        "'set' puts a value in the box, 'change by' adds to it. one block makes the score climb forever. i was going to hand-edit a zero for all eternity.",
      ],
      questions: [
        "when the player grabs a coin, how should the score go up by itself?",
        "is there a block that adds to a variable instead of replacing it?",
        "what's the difference between 'set score to 5' and 'change score by 5'?",
      ],
      scaffold: "small one: which block ADDS to a variable — 'set to', or 'change by'?",
      spar: "the player just scored a point. show me how the score goes from whatever it is now to one more, without me retyping anything.",
      chapter: { title: "Plus One", tease: "a block that makes a number go up on its own. gloam is not emotionally ready." },
      giveaways: ["change by", "change score by", "set to", "add to it", "adds one", "increase"],
      evidence: ["change", "set", "add", "increase", "plus", "by 1", "by one", "update", "goes up", "increment"],
      recap:
        "You change a variable with 'set' (put a new value in) or 'change by' (add or subtract). 'change score by 1' adds one to whatever the box already holds.",
      notebook: {
        right: ["'set' puts a new value in the box.", "'change by 1' adds one to what's already there."],
        wrong: "to change the score you have to retype the number everywhere it appears.",
      },
      whatIf: {
        scenario: "what if the player loses a life — how do you make 'lives' go down by one?",
        truth: "Use 'change lives by -1', which subtracts one from whatever is in the lives box.",
        misconception: "Delete the lives variable and make a new one with a smaller number.",
      },
    },
    {
      id: "use",
      name: "Use it anywhere",
      truth:
        "Because it has a name, you can USE the variable anywhere — show it on screen, or check it, like 'if score > 10'. Every place that says 'score' reads the same box.",
      misconception: "Each place that needs the score needs its own separate copy of the number.",
      misconceptions: [
        { id: "separate-copies", label: "separate copies", belief: "every place that uses the score has its own separate number" },
        { id: "cant-check", label: "can't check a variable", belief: "you can't ask questions about a variable, like whether it's big enough" },
      ],
      beliefs: [
        "if i show the score AND check the score, those are two different numbers, right? i'd track both.",
        "so everywhere i write 'score', it's the... same box?",
        "so i can show the box on screen AND ask 'is score > 10?' and they're the same value?",
        "every 'score' is the same box: show it, check it, compare it. one source of truth. i had like four secret scores before and none of them agreed.",
      ],
      questions: [
        "how does the game win-screen know the final score? where does it get it from?",
        "can you ASK a question about a variable, like whether the score is high enough to win?",
        "if i change the score, does the number on screen change too? why?",
      ],
      scaffold: "quick one: if ten blocks all say 'score', how many actual boxes is that?",
      spar: "my scoreboard shows 50 but my 'you win' check still thinks it's 0. what did i do wrong with my variable?",
      chapter: { title: "One Source of Truth", tease: "gloam kept four different scores. they have never once agreed." },
      giveaways: ["same variable", "same box", "use it anywhere", "check it", "compare", "if score", "read it"],
      evidence: ["use", "show", "display", "check", "compare", "if", "greater", "same box", "same variable", "read", "everywhere"],
      recap:
        "Because a variable has a name, you can use it anywhere — show it, or check it with 'if score > 10'. Every place that says 'score' reads the very same box, so there's one number everyone agrees on.",
      notebook: {
        right: ["every place that says 'score' reads the same box.", "you can check a variable, like 'if score > 10'."],
        wrong: "each place that uses the score keeps its own separate copy of the number.",
      },
      whatIf: {
        scenario: "what if you want a 'you win!' message only when the score passes 100?",
        truth: "Check the variable: 'if score > 100, show you win'. It reads the same score box the rest of the game updates.",
        misconception: "Make a second score variable just for the win-check so it doesn't interfere.",
      },
    },
  ],
  sequence: {
    conceptId: "change",
    cards: ["you make a box named 'score'", "you set it to 0 at the start", "when the player grabs a coin...", "'change score by 1' adds one to the box", "the scoreboard reading the box goes up"],
    why: "A variable is a named box, 'change by' adds to whatever it holds, and every place that reads the box sees the new value — so the score climbs on its own and shows everywhere.",
  },
  storyBeats: [
    "the valley is dark. a single 0 glows, stubbornly.",
    "a little light. a number just went up by itself.",
    "the hills are catching the light. the scoreboard is climbing.",
    "the whole valley is waking up, counting as it goes.",
    "every candle is lit. one score, agreed on everywhere.",
  ],
  finale:
    "ok. i get variables. a named box, 'change by' to move it, and the same box everywhere. my permanent zero is free now. you're a good teacher. tell no one about the four secret scores.",
};
