import type { LessonBlueprint } from "./types";

/**
 * Built-in CODING lesson #3 (coding-centre version — see CLAUDE.md "CODING-CENTRE PROTÉGÉ").
 * A kid who just learned EVENTS ("when this happens, do that") teaches Gloam. Gloam has been manually checking
 * everything, every moment, in a panic — it has never heard that code can just WAIT for a thing to happen.
 * Senior age style (dry, lowercase).
 */
export const events: LessonBlueprint = {
  id: "events",
  ageStyle: "senior",
  grade: 8,
  topic: "events",
  topicWords: ["event", "when", "press", "button", "click", "happens", "react", "start", "collide", "touch", "input", "key", "block", "code", "run", "trigger"],
  title: "Events: when this, do that",
  subject: "Coding — events",
  opener:
    "so to make the sprite jump when i press the button, i wrote code that checks 'is the button pressed? is it pressed now? how about now?' forever. i am so tired. the sprite is also tired. ...there's a better way, isn't there.",
  concepts: [
    {
      id: "when",
      name: "An event runs code when something happens",
      truth:
        "An event block runs the code inside it WHEN a thing happens — like 'on button A pressed, jump'. You don't run it yourself; the event fires it at the right moment.",
      misconception: "Code just runs once from top to bottom, so it can't do something later when you click.",
      misconceptions: [
        { id: "top-to-bottom", label: "code runs once, in order", belief: "code runs top to bottom one time and then it's done, it can't react later" },
        { id: "i-run-it", label: "i have to run it", belief: "i have to make the code run at the right moment myself" },
      ],
      beliefs: [
        "code runs top to bottom, once. so if i want a jump-on-press, it has to be... already happening at the top?",
        "there's a block that says 'ON button pressed'? on? like, it waits?",
        "so i put the jump INSIDE 'on button A pressed', and the press itself runs it?",
        "an event runs its code WHEN the thing happens — 'on A pressed, jump'. the press triggers it. i don't have to stand there asking the button how it's feeling.",
      ],
      questions: [
        "so how would YOU make the sprite jump the moment i press A, without asking the button a million times?",
        "is there a block that only runs when something specific happens?",
        "if i put 'jump' inside an 'on button pressed' block, when does it jump?",
      ],
      scaffold: "tiny one: an 'on button A pressed' block runs its code WHEN?",
      spar: "my jump code is inside 'on A pressed' and i never call it myself. so how does the sprite ever actually jump?",
      chapter: { title: "Is It Pressed Now", tease: "gloam has asked the button if it's pressed nine million times. the button is begging for a break." },
      giveaways: ["event", "on button", "when", "on press", "when pressed", "triggers", "fires"],
      evidence: ["event", "when", "on", "press", "button", "click", "happens", "trigger", "fire", "key", "input"],
      recap:
        "An event block runs the code inside it WHEN something happens — like 'on button A pressed, jump'. You don't run it; the event fires it at the right moment.",
      notebook: {
        right: ["an event runs code when something happens.", "'on button A pressed' runs its blocks the moment A is pressed."],
        wrong: "code only runs once top to bottom, so it can't react to a click later.",
      },
      whatIf: {
        scenario: "what if you want a coin sound to play the instant the player touches a coin?",
        truth: "Put the sound inside an 'on sprite overlaps coin' event — touching the coin fires it right then.",
        misconception: "Put the sound at the top of the program so it's ready, and it'll play when needed.",
      },
    },
    {
      id: "react",
      name: "The program reacts without you watching",
      truth:
        "Events let the program wait and react on its own, so you DON'T sit there checking 'did it happen yet?' over and over. The computer watches for the event for you.",
      misconception: "You have to keep asking, again and again, whether the thing has happened yet.",
      misconceptions: [
        { id: "keep-asking", label: "keep asking forever", belief: "you have to keep checking 'did they press it yet?' over and over yourself" },
        { id: "events-are-slow", label: "events miss things", belief: "an event will miss the press unless you're also checking constantly" },
      ],
      beliefs: [
        "so i still have to keep asking 'pressed yet? pressed yet?' just... inside the event? right?",
        "wait, the computer watches for the press FOR me?",
        "so once i set up the event, i can stop checking — it just fires when the press happens?",
        "events mean the computer watches and reacts on its own. i can walk away. i spent a week being a human button-sensor for no reason.",
      ],
      questions: [
        "once you set up 'on button pressed', do you still have to keep checking the button yourself?",
        "who actually watches for the press — you, or the computer?",
        "why is an event better than my 'is it pressed now? now? now?' loop?",
      ],
      scaffold: "small one: with an event set up, do YOU keep checking the button, or does the computer?",
      spar: "my old code checked the button every frame; the event version doesn't check at all. so how does the event never miss a press?",
      chapter: { title: "Walk Away", tease: "gloam has been a human button-sensor for a week. it may cry." },
      giveaways: ["reacts", "watches for", "waits for", "don't check", "stop checking", "handles it", "automatically"],
      evidence: ["react", "watch", "wait", "automatic", "itself", "handle", "stop checking", "don't have to", "listens", "respond"],
      recap:
        "Events let the program wait and react on its own — the computer watches for the event, so you don't sit there checking 'did it happen yet?' over and over.",
      notebook: {
        right: ["the computer watches for the event for you.", "once an event is set up, you don't keep checking."],
        wrong: "you still have to keep asking whether the thing has happened, even with an event.",
      },
      whatIf: {
        scenario: "what if you want something to happen the moment the player's score hits 100 — must you check the score every frame?",
        truth: "No — with an event (or a check tied to when score changes) the program reacts when it hits 100; you don't manually poll it every frame.",
        misconception: "You must keep asking 'is score 100 yet?' on every single frame or you'll miss it.",
      },
    },
    {
      id: "many",
      name: "Many events at once",
      truth:
        "A program can have many events, each running its own code — 'on start' sets things up, 'on A pressed' jumps, 'on overlap' grabs a coin. They all wait at the same time.",
      misconception: "A program can only do one thing in order; it can't react to lots of different things.",
      misconceptions: [
        { id: "one-thing", label: "one thing only", belief: "a program can only respond to one event or do one thing at a time" },
        { id: "events-conflict", label: "events clash", belief: "if you have two events, they fight and only one works" },
      ],
      beliefs: [
        "a program does one thing. so i get ONE event. i'll pick jumping, i guess.",
        "you can have a bunch of 'on something' blocks? all at once?",
        "so 'on start', 'on A pressed', and 'on coin touched' can all sit there waiting together?",
        "a program can hold many events, each with its own code, all waiting at once. my game can start, jump, AND grab coins. i was rationing events like they were snacks.",
      ],
      questions: [
        "a real game reacts to the start, your keys, AND collisions. how many events is that?",
        "can a program have more than one event block waiting at the same time?",
        "do two events fight each other, or can they both just wait and fire when their thing happens?",
      ],
      scaffold: "quick one: can a program have more than one 'on something' event at a time — yes or no?",
      spar: "my game needs to set up on start, jump on a press, and score on a coin. convince me one program can hold all three events at once.",
      chapter: { title: "All At Once", tease: "gloam thought it got exactly one event, ever. it has been rationing them like snacks." },
      giveaways: ["many events", "multiple events", "lots of events", "several", "all at once", "each event", "more than one"],
      evidence: ["many", "multiple", "several", "lots", "different", "each", "all at once", "both", "start", "overlap", "collide"],
      recap:
        "A program can have many events at once, each running its own code — 'on start' sets up, 'on A pressed' jumps, 'on overlap' grabs a coin. They all wait at the same time and fire when their thing happens.",
      notebook: {
        right: ["a program can have many events waiting at once.", "each event runs its own code when its thing happens."],
        wrong: "a program can only react to one event or do one thing at a time.",
      },
      whatIf: {
        scenario: "what if a game needs to: start a timer, move on arrow keys, and end when the player is hit?",
        truth: "That's three events — 'on start', 'on key pressed', and 'on overlap with enemy' — all waiting together, each firing when its own thing happens.",
        misconception: "You'd have to pick the most important one, because a program can only handle a single event.",
      },
    },
  ],
  sequence: {
    conceptId: "when",
    cards: ["you grab an 'on button A pressed' block", "you put the jump code inside it", "you stop writing 'is it pressed?' checks", "the computer watches the button for you", "the press fires the jump, right on time"],
    why: "An event runs its code when the thing happens, and the computer watches for it — so one 'on pressed' block replaces an exhausting loop of 'is it pressed now?' checks.",
  },
  storyBeats: [
    "the valley is dark. a button waits, unpressed, patient.",
    "a little light. something happened, and code answered.",
    "the hills are catching the light. events are waiting everywhere.",
    "the whole valley is waking up, reacting as it goes.",
    "every candle is lit. the game listens for everything now.",
  ],
  finale:
    "ok. i get events. 'when this, do that', the computer watches for me, and i can have a whole pile of them waiting at once. i'm no longer a human button-sensor. you're a good teacher. the button says thank you too.",
};
