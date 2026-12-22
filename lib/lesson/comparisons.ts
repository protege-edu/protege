import type { LessonBlueprint } from "./types";

/**
 * Built-in CODING lesson (coding-centre — see CLAUDE.md "CODING-CENTRE PROTÉGÉ"). Yellow belt, block coding.
 * A kid who just learned COMPARISONS & BOOLEANS teaches Gloam. Gloam thinks every question has a long paragraph
 * answer and has never met a value that's only true or false. Senior age style (dry, lowercase).
 */
export const comparisons: LessonBlueprint = {
  id: "comparisons",
  ageStyle: "senior",
  grade: 8,
  topic: "comparisons and booleans",
  topicWords: ["compare", "true", "false", "boolean", "greater", "less", "equal", "than", "yes", "no", "check", "condition", "and", "or", "not", "block"],
  title: "True or false, nothing else",
  subject: "Coding — comparisons and booleans",
  opener:
    "so i asked my code 'is the score high enough?' and it gave me back the number 47. which, like, thanks? i don't know what to DO with 47. i wanted an answer, not a vibe. ...you're going to tell me there's a block for this.",
  concepts: [
    {
      id: "boolean",
      name: "A boolean is just true or false",
      truth:
        "A boolean is a value that's only ever true or false — nothing in between. It's the answer to a yes/no question, and code can store it or check it like any other value.",
      misconception: "Every value in code is a number or some text; there's no such thing as a plain yes/no answer.",
      misconceptions: [
        { id: "no-such-value", label: "no yes/no value", belief: "code only has numbers and text, not a plain true/false value" },
        { id: "true-is-one", label: "true is just 1", belief: "'true' is really just the number 1, not its own kind of value" },
      ],
      beliefs: [
        "a value is a number or some words. 'is the door locked?' isn't a value, that's a whole question.",
        "there's a value that's just... true? or false? and that's the whole value?",
        "so 'is it locked' can be a boolean — true or false — and i can store that?",
        "a boolean is only ever true or false, the answer to a yes/no question. i was trying to answer yes/no questions with paragraphs. the door is locked: true. done.",
      ],
      questions: [
        "'is the player alive?' — what's the shortest possible answer to that in code?",
        "can a value just be yes or no, instead of a number or text?",
        "how many possible values does a boolean have?",
      ],
      scaffold: "tiny one: a boolean can be how many things — true and false only, or any number?",
      spar: "my code stores 'alive' as the number 47. explain why a boolean would be the right kind of value for 'alive' instead.",
      chapter: { title: "Yes Or No", tease: "gloam answers 'is the door locked?' with a three-paragraph essay. the door just wanted a yes." },
      giveaways: ["boolean", "true or false", "only two", "yes or no", "either true or false", "just true, just false"],
      evidence: ["boolean", "true", "false", "yes", "no", "two", "either", "only", "value", "answer"],
      recap:
        "A boolean is a value that's only ever true or false — nothing in between. It's the answer to a yes/no question, and code can store it or check it like any other value.",
      notebook: {
        right: ["a boolean is only ever true or false.", "it's the answer to a yes/no question."],
        wrong: "code only has numbers and text; there's no plain true/false value.",
      },
      whatIf: {
        scenario: "what if the game needs to remember whether the player has unlocked the boss door?",
        truth: "Store a boolean 'bossUnlocked' that's true or false. The whole fact fits in one true/false value.",
        misconception: "Store a number that somehow represents 'unlocked', since booleans aren't real values.",
      },
    },
    {
      id: "compare",
      name: "Comparisons give back a boolean",
      truth:
        "A comparison like 'score > 10' or 'lives == 0' doesn't give you a number — it gives back a boolean, true or false, depending on whether the comparison holds right now.",
      misconception: "Comparing two numbers gives you a number back, like the bigger one or the difference.",
      misconceptions: [
        { id: "returns-number", label: "comparing returns a number", belief: "'score > 10' hands back a number, like the score or the gap" },
        { id: "equals-sets", label: "== sets the value", belief: "checking 'lives == 0' actually makes lives become 0" },
      ],
      beliefs: [
        "so 'score > 10'... gives me back the score? or the 10? one of the numbers, surely.",
        "a comparison hands back true or false, not a number at all?",
        "so 'score > 10' is true when the score passes 10, and that true/false is what i get?",
        "a comparison gives back a boolean — 'score > 10' is true or false, never a number. '>' and '==' are how i turn numbers into a yes/no i can actually use.",
      ],
      questions: [
        "when you write 'score > 10', what kind of value comes back out?",
        "does comparing two numbers give you a number, or a true/false?",
        "what's the difference between '=' to set a value and '==' to compare one?",
      ],
      scaffold: "small one: 'score > 10' gives back a number, or a true/false?",
      spar: "i tried to store 'score > 10' expecting a number and my game broke. explain what a comparison actually produces.",
      chapter: { title: "Greater Than, Answered", tease: "gloam wrote 'score > 10' and waited for a number. it is still waiting." },
      giveaways: ["gives back true or false", "returns a boolean", "comes out true", "evaluates to", "results in true", "produces a boolean"],
      evidence: ["compare", "greater", "less", "equal", "than", "true", "false", "boolean", ">", "<", "==", "comes out"],
      recap:
        "A comparison like 'score > 10' or 'lives == 0' gives back a boolean — true or false — depending on whether the comparison holds right now. It turns numbers into a yes/no you can act on.",
      notebook: {
        right: ["a comparison like 'score > 10' gives back true or false.", "'==' checks if two values are equal; it doesn't set anything."],
        wrong: "comparing two numbers gives you a number back, like the bigger one.",
      },
      whatIf: {
        scenario: "what if the game should know whether the timer has run out?",
        truth: "Compare: 'time <= 0' gives back true when the timer is done and false while it's still going.",
        misconception: "'time <= 0' hands back the number of seconds left.",
      },
    },
    {
      id: "logic",
      name: "Combine them with and / or / not",
      truth:
        "You can glue booleans together: 'and' is true only when both are true, 'or' is true when either is, and 'not' flips a boolean. That lets you ask one combined question like 'has the key AND the door is shut'.",
      misconception: "You can only check one thing at a time; two conditions always need two separate checks.",
      misconceptions: [
        { id: "one-at-a-time", label: "one condition at a time", belief: "you can only test one thing, so two conditions mean two separate ifs" },
        { id: "and-or-same", label: "and and or are the same", belief: "'and' and 'or' basically mean the same thing" },
      ],
      beliefs: [
        "to check two things i need two separate checks, one after the other. right? that's the only way.",
        "there's an 'and' block that takes two booleans and gives back one?",
        "so 'has key AND door shut' is true only when both are true, and 'or' is true when either is?",
        "'and' needs both true, 'or' needs either, 'not' flips it. i can ask one combined question instead of stacking a tower of separate checks. 'not' alone just saved my whole 'is it NOT night' mess.",
      ],
      questions: [
        "how would you check the player has the key AND is standing on the door, in one condition?",
        "is there a way to join two true/false checks into one?",
        "what's the difference between 'and' and 'or' when you join two conditions?",
      ],
      scaffold: "quick one: 'A and B' is true when — both are true, or just one of them?",
      spar: "i want 'alive and not frozen'. i only used 'and'. explain what 'not' adds and why 'or' would be wrong here.",
      chapter: { title: "And, Or, Not", tease: "gloam just learned it can join two questions into one. it is combining everything, including things that shouldn't be." },
      giveaways: ["and", "or", "not", "both true", "either one", "flips it", "combine conditions"],
      evidence: ["and", "or", "not", "both", "either", "combine", "flip", "opposite", "true", "false", "together"],
      recap:
        "You can glue booleans together: 'and' is true only when both are true, 'or' is true when either is, and 'not' flips a boolean. That lets you ask one combined question instead of stacking separate checks.",
      notebook: {
        right: ["'and' is true only when both parts are true.", "'or' is true when either part is; 'not' flips a boolean."],
        wrong: "you can only check one condition at a time, so two things always need two ifs.",
      },
      whatIf: {
        scenario: "what if a secret door should open only when the player has the key and it's nighttime?",
        truth: "Join them with 'and': 'hasKey and isNight' is true only when both are true, so the door stays shut unless both hold.",
        misconception: "Use 'or', since you want to check two things and 'and'/'or' are the same.",
      },
    },
  ],
  sequence: {
    conceptId: "compare",
    cards: ["you ask 'is the score over 10?'", "you write the comparison 'score > 10'", "the comparison gives back true or false", "you can join it with 'and' / 'or' / 'not'", "the combined boolean answers your real question"],
    why: "A boolean is only true or false, a comparison turns numbers into that true/false, and and/or/not combine them — so code can answer a real yes/no question instead of juggling numbers.",
  },
  storyBeats: [
    "the valley is dark. a question hangs in the air with no clean answer.",
    "a little light. something came back as a plain 'true'.",
    "the hills are catching the light. comparisons are answering everywhere.",
    "the whole valley is waking up, deciding yes or no as it goes.",
    "every candle is lit. every question has a true-or-false answer now.",
  ],
  finale:
    "ok. i get booleans. true or false only, comparisons hand one back, and and/or/not join them up. the door says it's locked: true. that's all it ever wanted to tell me. you're a good teacher. the door is relieved.",
};
