import type { LessonBlueprint } from "./types";

/**
 * Built-in CODING lesson (coding-centre — see CLAUDE.md "CODING-CENTRE PROTÉGÉ"). Blue belt — JavaScript.
 * A kid who just learned STRINGS (text values, joining, length) teaches Gloam. Gloam keeps mixing up text and
 * numbers and thinks you can only ever show text you typed out in full. Senior age style (dry, lowercase).
 */
export const strings: LessonBlueprint = {
  id: "strings",
  ageStyle: "senior",
  grade: 8,
  topic: "strings",
  topicWords: ["string", "text", "quotes", "join", "combine", "message", "letter", "word", "length", "plus", "concatenate", "number", "value", "name", "block"],
  title: "Text in code: strings",
  subject: "Coding — strings (text values)",
  opener:
    "so i wanted my game to say 'Score: 7'. i typed Score: 7 with no quotes and the computer lost it. then i wrote quotes around 7 and now my math thinks 7 is a word and won't add it. text and numbers are at war and i'm caught in the middle. ...there are rules here, aren't there.",
  concepts: [
    {
      id: "quotes",
      name: "A string is text in quotes",
      truth:
        "A string is a piece of text — letters, words, anything — written inside quotes, like \"Game Over\". The quotes are how JavaScript knows it's text and not code or a number.",
      misconception: "Text in code is just typed like normal writing; quotes are optional decoration.",
      misconceptions: [
        { id: "no-quotes", label: "quotes are optional", belief: "you can type text without quotes and the computer understands it's words" },
        { id: "number-text-same", label: "\"7\" and 7 are the same", belief: "the text \"7\" and the number 7 are interchangeable" },
      ],
      beliefs: [
        "i typed Game Over. it's clearly words. why does the computer need quotes to figure that out.",
        "the quotes are what tell javascript 'this is text, not code'?",
        "so \"Game Over\" in quotes is a string, and without quotes it tries to run it as code?",
        "a string is text inside quotes — \"Game Over\". the quotes tell javascript it's text, not a command or a number. that's the whole war: quotes mark the border.",
      ],
      questions: [
        "how do you write the words 'Game Over' so the computer treats them as text, not code?",
        "why does the computer get confused when you type words without quotes?",
        "what do the quotes around a piece of text actually tell JavaScript?",
      ],
      scaffold: "tiny one: text in JavaScript goes inside what, so the computer knows it's words?",
      spar: "i typed 'Game Over' with no quotes and got an error. explain what the quotes would have told JavaScript.",
      chapter: { title: "Words Without Quotes", tease: "gloam typed its game-over message as plain words. javascript tried to run it as code. chaos." },
      giveaways: ["string", "in quotes", "quotes mark text", "quotation marks", "text value", "inside quotes"],
      evidence: ["string", "text", "quotes", "quotation", "letters", "words", "value", "inside", "mark", "message"],
      recap:
        "A string is a piece of text — letters, words, anything — written inside quotes, like \"Game Over\". The quotes are how JavaScript knows it's text and not code or a number.",
      notebook: {
        right: ["a string is text inside quotes, like \"Game Over\".", "the quotes tell JavaScript it's text, not code."],
        wrong: "text in code is typed plainly; quotes are optional decoration.",
      },
      whatIf: {
        scenario: "what if the game should show the title 'The Last Candle'?",
        truth: "Write it as a string in quotes: \"The Last Candle\" — the quotes make JavaScript treat it as text to display.",
        misconception: "Type the title without quotes; the computer will know it's a name.",
      },
    },
    {
      id: "join",
      name: "Join strings to build a message",
      truth:
        "You combine strings (and values) with '+', called joining or concatenation: \"Score: \" + score makes \"Score: 7\". It glues the text and the value into one new string.",
      misconception: "You can only ever show text exactly as you typed it; you can't stitch in a changing value.",
      misconceptions: [
        { id: "cant-combine", label: "can't mix text and values", belief: "you must type the whole message out; you can't drop a variable into it" },
        { id: "plus-adds-text", label: "+ adds the numbers", belief: "'\"Score: \" + 7' does math and gives a number" },
      ],
      beliefs: [
        "to show 'Score: 7' i'd have to type the exact message... but the score changes. so i type a new message every time? ugh.",
        "there's a '+' that GLUES text together instead of adding?",
        "so \"Score: \" + score sticks the number onto the end of the words?",
        "'+' joins strings — \"Score: \" + score becomes \"Score: 7\", and it updates as the score does. '+' on text glues; it doesn't add. finally, one message that follows the real score.",
      ],
      questions: [
        "how would you show 'Score: ' followed by whatever the score currently is?",
        "is there a way to stick a variable's value onto some text?",
        "what does \"Score: \" + 7 give you — a number, or a piece of text?",
      ],
      scaffold: "small one: which symbol JOINS two strings together — '+', or '-'?",
      spar: "i want the message to always show the live score but i keep retyping it. explain how joining with '+' builds it once.",
      chapter: { title: "Stuck Together", tease: "gloam retypes 'Score: 7', then 'Score: 8', then 'Score: 9' by hand. the '+' that joins text would have done it once." },
      giveaways: ["join", "concatenate", "combine with plus", "glue text", "stick together", "plus joins strings"],
      evidence: ["join", "combine", "concatenate", "plus", "+", "glue", "stick", "together", "message", "build", "add text"],
      recap:
        "You combine strings (and values) with '+', called joining or concatenation: \"Score: \" + score makes \"Score: 7\". It glues the text and the value into one new string.",
      notebook: {
        right: ["'+' joins strings: \"Score: \" + score makes \"Score: 7\".", "joining glues text and values into one string."],
        wrong: "you can only show text exactly as typed; you can't stitch in a value.",
      },
      whatIf: {
        scenario: "what if a level-up message should say the player's name, like 'Nice work, Ivy!'?",
        truth: "Join the pieces: \"Nice work, \" + name + \"!\" — it builds one string using whatever name holds.",
        misconception: "Type out the full message for every possible player name.",
      },
    },
    {
      id: "inspect",
      name: "A string has length and parts you can read",
      truth:
        "Strings carry useful info and tools: '.length' tells you how many characters are in it, and you can check or pull out parts. A string isn't one solid blob — it's text you can measure and inspect.",
      misconception: "A string is a single solid thing; you can't ask anything about it or look inside.",
      misconceptions: [
        { id: "opaque", label: "a string is a solid blob", belief: "you can't measure a string or look at its parts" },
        { id: "length-is-value", label: "length is the text itself", belief: "'.length' gives back the text, not a count" },
      ],
      beliefs: [
        "a string is just... the text. you show it or you don't. you can't ASK it anything, right?",
        "there's a '.length' that tells me how many characters are in it?",
        "so \"cat\".length is 3, and i can check or grab parts of a string?",
        "a string has length and parts i can read — \"cat\".length is 3. it's measurable text, not a solid blob. i can check a name's length to stop someone entering a 400-letter one.",
      ],
      questions: [
        "how would you find out how many letters are in a player's name?",
        "can you ask a string questions, like how long it is?",
        "what does \"cat\".length give you back?",
      ],
      scaffold: "quick one: '.length' on a string gives you back a number (how long it is), or the text itself?",
      spar: "i want to reject a nickname longer than 12 characters. explain how '.length' lets me check that.",
      chapter: { title: "How Long Is It", tease: "gloam thinks a string is a sealed box. it just discovered '.length' and is measuring everything in sight." },
      giveaways: ["length", "how many characters", "count the letters", "look inside", "inspect the string", "measure it"],
      evidence: ["length", "character", "letter", "count", "how many", "part", "inspect", "measure", "inside", "property"],
      recap:
        "Strings carry useful info and tools: '.length' tells you how many characters are in it, and you can check or pull out parts. A string isn't one solid blob — it's text you can measure and inspect.",
      notebook: {
        right: ["'.length' tells you how many characters a string has.", "you can inspect and pull out parts of a string."],
        wrong: "a string is a single solid thing you can't look inside or measure.",
      },
      whatIf: {
        scenario: "what if a password must be at least 8 characters?",
        truth: "Check 'password.length >= 8' — '.length' counts the characters, so you can reject anything shorter.",
        misconception: "You can't tell how long a string is; you'd just have to trust it.",
      },
    },
  ],
  sequence: {
    conceptId: "join",
    cards: ["you write the text in quotes: \"Score: \"", "you want the live score after it", "you join them with '+': \"Score: \" + score", "the pieces glue into \"Score: 7\"", "it updates whenever the score changes"],
    why: "A string is text in quotes, '+' joins strings into one message, and '.length' lets you inspect it — so you build messages from live values instead of retyping them, and never confuse text with numbers.",
  },
  storyBeats: [
    "the valley is dark. a message sits half-written, missing its quotes.",
    "a little light. quotes went up, and text became text.",
    "the hills are catching the light. messages joining from live values.",
    "the whole valley is waking up, words and numbers finally at peace.",
    "every candle is lit. gloam builds any message it needs now.",
  ],
  finale:
    "ok. i get strings. text in quotes, '+' to join into a message, '.length' to measure it. text and numbers signed a treaty. my 'Score: 7' follows the real score now. you're a good teacher.",
};
