import type { LessonBlueprint } from "./types";

/**
 * Built-in CODING lesson (coding-centre — see CLAUDE.md "CODING-CENTRE PROTÉGÉ"). Blue belt — JavaScript.
 * A kid who just learned TYPED JS FUNCTIONS with parameters and return teaches Gloam. Gloam made functions in
 * blocks, but hard-codes every value inside and never gets an answer back out. Senior age style (dry, lowercase).
 */
export const jsFunctions: LessonBlueprint = {
  id: "js-functions",
  ageStyle: "senior",
  grade: 8,
  topic: "JavaScript functions",
  topicWords: ["function", "parameter", "argument", "return", "call", "value", "input", "output", "pass", "result", "javascript", "reuse", "give back", "block", "name"],
  title: "Functions with inputs and outputs",
  subject: "Coding — JavaScript functions, parameters and return",
  opener:
    "so i wrote a function 'dealDamage' that lowers the goblin's health by 10. works great. then the dragon needed to lose 25, so i wrote 'dealDamage2'. then the slime needed 5, so 'dealDamage3'. i have nine dealDamage functions now. ...i've done the copy-paste thing again, haven't i. just with functions this time.",
  concepts: [
    {
      id: "parameters",
      name: "Parameters let a function take inputs",
      truth:
        "A parameter is a named input a function accepts, written in its parentheses — 'function dealDamage(amount)'. The same function then works for any value you pass in, instead of one hard-coded number.",
      misconception: "A function always does the exact same thing with the same values baked inside it.",
      misconceptions: [
        { id: "hardcoded", label: "values baked in", belief: "a function's numbers are fixed inside it, so each new value needs a new function" },
        { id: "no-inputs", label: "functions take no inputs", belief: "you can't hand a value to a function; it only uses what's written inside" },
      ],
      beliefs: [
        "my 'dealDamage' lowers health by 10. always 10. for 25 i need a different function. that's just how it is.",
        "there's a thing in the parentheses — a parameter — that i can fill in when i call it?",
        "so 'dealDamage(amount)' takes whatever number i hand it, and uses THAT as the damage?",
        "a parameter is a named input in the parentheses — 'dealDamage(amount)' works for any number i pass. one function instead of nine. the number isn't baked in anymore, it's handed in.",
      ],
      questions: [
        "how would ONE 'dealDamage' function work for 10, 25, AND 5 damage?",
        "what goes inside a function's parentheses, and what's it for?",
        "why did you end up with nine dealDamage functions?",
      ],
      scaffold: "tiny one: the thing in a function's parentheses that lets you hand it a value is called a what?",
      spar: "i've got dealDamage, dealDamage2, dealDamage3. explain how a single parameter collapses them into one function.",
      chapter: { title: "Nine DealDamages", tease: "gloam made a function. then copy-pasted it nine times with different numbers. the parameter was right there." },
      giveaways: ["parameter", "input", "pass a value", "in the parentheses", "takes an argument", "hand it a value"],
      evidence: ["parameter", "input", "argument", "pass", "value", "parentheses", "takes", "give", "amount", "any"],
      recap:
        "A parameter is a named input a function accepts, written in its parentheses — 'function dealDamage(amount)'. The same function then works for any value you pass in, instead of one hard-coded number.",
      notebook: {
        right: ["a parameter is a named input in a function's parentheses.", "one function with a parameter works for any value you pass in."],
        wrong: "a function always uses the same values baked inside it.",
      },
      whatIf: {
        scenario: "what if you want one function that greets any player by name?",
        truth: "Give it a parameter: 'function greet(name)'. Call 'greet(\"Ivy\")' or 'greet(\"Max\")' — the same function works for any name.",
        misconception: "Write a separate greet function for each player's name.",
      },
    },
    {
      id: "arguments",
      name: "You pass arguments when you call it",
      truth:
        "When you CALL a function you pass actual values — the arguments — in its parentheses: 'dealDamage(25)'. Each argument fills the matching parameter, so the function runs with those exact values.",
      misconception: "The values in the parentheses when you call a function are just decoration; the function ignores them.",
      misconceptions: [
        { id: "ignored", label: "the values are ignored", belief: "whatever you put in the parentheses when calling doesn't actually get used" },
        { id: "set-elsewhere", label: "set the input elsewhere", belief: "you set the function's input by changing a variable, not by passing it in" },
      ],
      beliefs: [
        "so i wrote 'dealDamage(25)'... but does the 25 do anything? or is that just, like, a label?",
        "the 25 i pass actually becomes the 'amount' inside the function?",
        "so 'dealDamage(25)' runs the function with amount = 25, and 'dealDamage(5)' runs it with 5?",
        "the value i pass — the argument — fills the parameter, so 'dealDamage(25)' runs with amount = 25. i control what the function does each call, just by what i hand it.",
      ],
      questions: [
        "to make 'dealDamage' do 25 damage this time, what do you write when you call it?",
        "what happens to the number you put in the parentheses when you call a function?",
        "how does the function know whether you want 10 damage or 25?",
      ],
      scaffold: "small one: the value you put in the parentheses when calling a function — does the function use it, or ignore it?",
      spar: "i call 'dealDamage(25)' but the goblin always loses 10. explain how the argument is supposed to reach the parameter.",
      chapter: { title: "Hand It A Number", tease: "gloam calls dealDamage(25) and the goblin loses 10 anyway. the 25 is being ignored, and gloam wants to know why." },
      giveaways: ["argument", "pass it in", "fills the parameter", "when you call", "hand it 25", "becomes the parameter"],
      evidence: ["argument", "pass", "call", "value", "fills", "becomes", "parentheses", "give", "hand", "25", "input"],
      recap:
        "When you call a function you pass actual values — the arguments — in its parentheses: 'dealDamage(25)'. Each argument fills the matching parameter, so the function runs with those exact values.",
      notebook: {
        right: ["you pass arguments in the parentheses when you call a function.", "each argument fills the matching parameter."],
        wrong: "the values in the parentheses when you call are decoration the function ignores.",
      },
      whatIf: {
        scenario: "what if 'greet(name)' should welcome whoever just joined?",
        truth: "Pass their name as the argument: 'greet(\"Max\")' — 'Max' fills the 'name' parameter, so the function greets Max.",
        misconception: "The name in the parentheses doesn't matter; set a separate variable instead.",
      },
    },
    {
      id: "return",
      name: "return hands a value back",
      truth:
        "A function can give an answer back with 'return' — 'return a + b' sends the result to wherever the function was called, so you can store or use it: 'let total = add(2, 3)'. Without return, a function just does something and hands nothing back.",
      misconception: "A function can only DO things; it can't produce a value you catch and use.",
      misconceptions: [
        { id: "no-output", label: "functions have no output", belief: "a function runs code but can't give you a value back" },
        { id: "return-prints", label: "return just prints it", belief: "'return' shows the value on screen rather than handing it back to the code" },
      ],
      beliefs: [
        "a function DOES stuff — lowers health, moves a sprite. it can't, like, hand me a number back. can it?",
        "there's a 'return'? the function can give me a value to catch?",
        "so 'return a + b' sends the total back, and i can write 'let sum = add(2, 3)'?",
        "'return' hands a value back to where the function was called, so i can store it — 'let total = add(2, 3)'. a function isn't just an action anymore, it can be an answer.",
      ],
      questions: [
        "how would a function hand you back a total you can then store in a variable?",
        "is there a way for a function to produce a value, not just do something?",
        "what does 'let sum = add(2, 3)' put into sum?",
      ],
      scaffold: "quick one: the keyword that hands a value back out of a function is called what?",
      spar: "i wrote an 'add' function but 'let total = add(2, 3)' leaves total empty. explain what 'return' does and what i forgot.",
      chapter: { title: "Give It Back", tease: "gloam's add function adds perfectly and then keeps the answer to itself. 'return' is the word it never learned." },
      giveaways: ["return", "hands back", "gives a value", "catch the result", "sends it back", "produces a value"],
      evidence: ["return", "back", "value", "result", "give", "output", "catch", "store", "hands", "total", "answer"],
      recap:
        "A function can give an answer back with 'return' — 'return a + b' sends the result to wherever it was called, so you can store or use it. Without return, a function just does something and hands nothing back.",
      notebook: {
        right: ["'return' hands a value back out of a function.", "you can store it: 'let total = add(2, 3)'."],
        wrong: "a function can only do things; it can't give you a value to use.",
      },
      whatIf: {
        scenario: "what if you want a function that works out a player's final score and stores it?",
        truth: "Have it 'return' the result: 'function finalScore(base, bonus) { return base + bonus }', then 'let score = finalScore(50, 10)'.",
        misconception: "The function changes a global score variable instead, since functions can't return values.",
      },
    },
  ],
  sequence: {
    conceptId: "parameters",
    cards: ["you write 'function dealDamage(amount)'", "'amount' is a parameter — a named input", "you call it: 'dealDamage(25)' passes 25 in", "25 fills 'amount' and the function runs", "with 'return', it can even hand a value back"],
    why: "A parameter lets a function take any input, the argument you pass at the call fills it, and 'return' hands a value back out — so one function works for every value instead of being copy-pasted per number.",
  },
  storyBeats: [
    "the valley is dark. nine near-identical functions crowd the hillside.",
    "a little light. a parameter took a value, and nine became one.",
    "the hills are catching the light. arguments flowing into functions.",
    "the whole valley is waking up, results being handed back and used.",
    "every candle is lit. inputs in, answers out, one clean function.",
  ],
  finale:
    "ok. i get JavaScript functions. parameters take inputs, arguments fill them when i call, and 'return' hands a value back. my nine dealDamages are one function now. inputs in, answer out. you're a good teacher.",
};
