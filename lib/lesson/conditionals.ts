import type { LessonBlueprint } from "./types";

/**
 * Built-in CODING lesson #4 (coding-centre — see CLAUDE.md "CODING-CENTRE PROTÉGÉ").
 * A kid who just learned CONDITIONALS ("if this, then that") teaches Gloam. Gloam does the exact same thing no
 * matter what happens — it has never let its code DECIDE anything. Senior age style (dry, lowercase).
 */
export const conditionals: LessonBlueprint = {
  id: "conditionals",
  ageStyle: "senior",
  grade: 8,
  topic: "conditionals",
  topicWords: ["if", "then", "else", "condition", "true", "false", "check", "decide", "when", "otherwise", "compare", "greater", "equal", "code", "block"],
  title: "If this, then that",
  subject: "Coding — conditionals",
  opener:
    "so my game plays the win sound. always. the second it starts. win sound, instantly, every time, forever. i figure you win eventually, so why wait. ...you have that look again.",
  concepts: [
    {
      id: "if",
      name: "An 'if' only runs when it's true",
      truth:
        "An 'if' block runs the code inside it ONLY when its condition is true — 'if touching the coin, add a point'. If it's not true, that code is skipped.",
      misconception: "All your code always runs; a program can't decide to do something only sometimes.",
      misconceptions: [
        { id: "always-runs", label: "everything always runs", belief: "all the code runs every time, it can't skip or decide" },
        { id: "if-is-a-label", label: "'if' is decoration", belief: "the 'if' block doesn't really check anything, the inside just runs anyway" },
      ],
      beliefs: [
        "the win sound just plays. that's what sounds do. you put them in, they go.",
        "there's a block that... only runs sometimes? based on something?",
        "so 'if touching coin, play sound' only plays it WHEN i touch the coin?",
        "an 'if' runs its code only when the condition is true, and skips it otherwise. my win sound should've been 'IF you win'. i was just congratulating everyone immediately.",
      ],
      questions: [
        "so when SHOULD the win sound play? not instantly, i'm now realizing.",
        "is there a block that only runs when something specific is true?",
        "if i wrap the sound in 'if touching coin', when does it play?",
      ],
      scaffold: "tiny one: an 'if' block runs its code when the condition is... what?",
      spar: "my 'game over' screen shows the instant the game starts. explain what i forgot to put around it.",
      chapter: { title: "You Win Immediately", tease: "gloam's game plays the victory sound at the start. every time. it is very confident." },
      giveaways: ["if block", "only when", "only if", "when it's true", "condition is true", "checks if", "skips"],
      evidence: ["if", "when", "true", "condition", "check", "only", "skip", "decide", "sometimes"],
      recap:
        "An 'if' block runs its code only when its condition is true — like 'if touching the coin, add a point'. When the condition isn't true, that code is skipped.",
      notebook: {
        right: ["an 'if' only runs its code when the condition is true.", "if the condition is false, that code is skipped."],
        wrong: "all code always runs; a program can't choose to skip something.",
      },
      whatIf: {
        scenario: "what if you want a door to open only when the player has the key?",
        truth: "Wrap the open-door code in 'if player has key' — it only runs when that's true, so the door stays shut otherwise.",
        misconception: "Just put the open-door code in; it'll open at the right time on its own.",
      },
    },
    {
      id: "else",
      name: "'else' does the other thing",
      truth:
        "An 'if / else' picks between TWO paths: the 'if' code when the condition is true, the 'else' code when it's false. One or the other runs, never both.",
      misconception: "You can only make something happen when true; you can't do a different thing when it's false.",
      misconceptions: [
        { id: "only-true", label: "only handles 'true'", belief: "you can only run code when something is true, not a different thing when it's false" },
        { id: "both-run", label: "both run", belief: "the 'if' part and the 'else' part both run every time" },
      ],
      beliefs: [
        "so if i want something to happen when it's false, i... write a second if for 'not that'? i guess?",
        "there's an 'else'? that handles the false case for me?",
        "so 'if score > 10, win, else, keep playing' — one or the other happens?",
        "'if/else' picks one of two paths: the if-code when true, the else-code when false, never both. i had like four overlapping ifs fighting each other.",
      ],
      questions: [
        "what should happen in your game when the condition ISN'T true — does anything?",
        "is there a block for the 'otherwise' case, so you don't write a second if?",
        "with an if/else, can both parts run at once, or just one?",
      ],
      scaffold: "small one: in an if/else, how many of the two parts actually run — one, or both?",
      spar: "i want a locked door to say 'locked!' when i don't have the key, and open when i do. why is if/else cleaner than two separate ifs?",
      chapter: { title: "Or Else", tease: "gloam handles 'true'. the entire concept of 'false' has caught it off guard." },
      giveaways: ["else", "otherwise", "if else", "the other path", "one or the other", "false case"],
      evidence: ["else", "otherwise", "false", "two paths", "or", "instead", "one or the other", "either"],
      recap:
        "An 'if / else' picks between two paths: the 'if' code runs when the condition is true, the 'else' code when it's false. Exactly one of them runs, never both.",
      notebook: {
        right: ["'else' runs when the 'if' condition is false.", "in an if/else, exactly one path runs."],
        wrong: "you can only do something when a condition is true, not a different thing when it's false.",
      },
      whatIf: {
        scenario: "what if a quiz should say 'correct!' for the right answer and 'try again' for anything else?",
        truth: "Use if/else: 'if answer is right, say correct, else say try again'. One message or the other shows, never both.",
        misconception: "Show 'correct!' in an if, and 'try again' will somehow know not to show.",
      },
    },
    {
      id: "compare",
      name: "Comparisons make the condition",
      truth:
        "The condition is usually a comparison that's true or false — 'score > 10', 'lives == 0', 'time < 5'. The 'if' checks that comparison each time it runs.",
      misconception: "You can't ask if-questions about numbers, like whether the score is big enough.",
      misconceptions: [
        { id: "no-number-checks", label: "can't check numbers", belief: "you can't compare numbers to decide things, like 'is the score over 10?'" },
        { id: "equals-sets", label: "== sets the value", belief: "checking 'lives == 0' actually sets lives to 0" },
      ],
      beliefs: [
        "the 'if' needs a true-or-false... but my score is a number. those don't mix. right?",
        "you can put 'score > 10' as the condition? a comparison?",
        "so 'if score > 10' is true when the score passes 10, and that's what the if checks?",
        "the condition is a comparison — 'score > 10', 'lives == 0' — that comes out true or false. '>' and '==' are how my if actually asks a question.",
      ],
      questions: [
        "how would the game know the player has 'enough' points to win — what's the condition?",
        "can a condition be a comparison, like 'is the score greater than 10'?",
        "what's the difference between '=' to set a value and '==' to check one?",
      ],
      scaffold: "quick one: is 'score > 10' something that comes out true/false, or a number?",
      spar: "my 'you win' fires at score 3, not 100. the condition is 'score > 10'... no wait, i wrote 'score > 1'. explain what the comparison is actually doing.",
      chapter: { title: "Greater Than", tease: "gloam just learned numbers can be compared. it is re-examining its whole life." },
      giveaways: ["greater than", "less than", "equal to", "comparison", "score >", "==", "compare numbers"],
      evidence: ["greater", "less", "equal", "compare", "==", ">", "<", "more than", "at least", "condition", "number"],
      recap:
        "The condition is usually a comparison that comes out true or false — 'score > 10', 'lives == 0', 'time < 5'. The 'if' checks that comparison each time it runs.",
      notebook: {
        right: ["a condition is often a comparison, like 'score > 10'.", "comparisons come out true or false."],
        wrong: "you can't compare numbers to make decisions in code.",
      },
      whatIf: {
        scenario: "what if a boss should only appear once the player's score passes 50?",
        truth: "Use 'if score > 50, spawn boss' — the comparison is true once the score crosses 50, and the if runs then.",
        misconception: "You can't check the score like that; you'd just have to guess when to spawn the boss.",
      },
    },
  ],
  sequence: {
    conceptId: "else",
    cards: ["the player reaches the exit", "the game checks: 'does the player have the key?'", "if yes → the door opens", "else → it says 'locked!'", "exactly one of those happens"],
    why: "An if checks a true/false condition (often a comparison), runs its code only when true, and an else handles the false case — so the game decides what to do instead of doing everything at once.",
  },
  storyBeats: [
    "the valley is dark. a door waits, locked, deciding nothing.",
    "a little light. a condition came out true for the first time.",
    "the hills are catching the light. the game is making choices.",
    "the whole valley is waking up, deciding as it goes.",
    "every candle is lit. nothing runs now unless it should.",
  ],
  finale:
    "ok. i get conditionals. 'if' runs only when it's true, 'else' handles false, and the condition is a comparison. my win sound now waits until you actually win. groundbreaking. you're a good teacher.",
};
